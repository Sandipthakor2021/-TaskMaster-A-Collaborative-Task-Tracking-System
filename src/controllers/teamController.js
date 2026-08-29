const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');
const ApiResponse = require('../utils/ApiResponse');
const Team = require('../models/Team');
const User = require('../models/User');
const notify = require('../utils/notify');

/**
 * Loads a team by id and throws 404 if not found. Does not check membership.
 */
async function loadTeamOr404(id) {
  const team = await Team.findById(id).populate('owner', 'name email avatar').populate('members.user', 'name email avatar');
  if (!team) throw ApiError.notFound('Team not found');
  return team;
}

/**
 * @route   POST /api/teams
 * @desc    Create a new team/project. Creator becomes the owner.
 * @access  Private
 */
const createTeam = asyncHandler(async (req, res) => {
  const { name, description } = req.body;

  const team = await Team.create({
    name,
    description,
    owner: req.user._id,
    members: [{ user: req.user._id, role: 'owner' }],
  });

  new ApiResponse(201, { team }, 'Team created successfully').send(res);
});

/**
 * @route   GET /api/teams
 * @desc    List teams the logged-in user belongs to
 * @access  Private
 */
const listTeams = asyncHandler(async (req, res) => {
  const teams = await Team.find({ 'members.user': req.user._id })
    .populate('owner', 'name email avatar')
    .sort('-createdAt');

  new ApiResponse(200, { teams, count: teams.length }).send(res);
});

/**
 * @route   GET /api/teams/:id
 * @desc    Get a single team's details (members only)
 * @access  Private
 */
const getTeam = asyncHandler(async (req, res) => {
  const team = await loadTeamOr404(req.params.id);
  if (!team.isMember(req.user._id)) {
    throw ApiError.forbidden('You are not a member of this team');
  }
  new ApiResponse(200, { team }).send(res);
});

/**
 * @route   PUT /api/teams/:id
 * @desc    Update team name/description (owner or admin only)
 * @access  Private
 */
const updateTeam = asyncHandler(async (req, res) => {
  const team = await loadTeamOr404(req.params.id);
  const role = team.roleOf(req.user._id);
  if (!['owner', 'admin'].includes(role)) {
    throw ApiError.forbidden('Only the team owner or an admin can update the team');
  }

  Object.assign(team, req.body);
  await team.save();

  new ApiResponse(200, { team }, 'Team updated successfully').send(res);
});

/**
 * @route   DELETE /api/teams/:id
 * @desc    Delete a team (owner only)
 * @access  Private
 */
const deleteTeam = asyncHandler(async (req, res) => {
  const team = await Team.findById(req.params.id);
  if (!team) throw ApiError.notFound('Team not found');

  if (team.owner.toString() !== req.user._id.toString()) {
    throw ApiError.forbidden('Only the team owner can delete the team');
  }

  await team.deleteOne();
  new ApiResponse(200, null, 'Team deleted successfully').send(res);
});

/**
 * @route   POST /api/teams/:id/invite
 * @desc    Invite a user (by email) to join the team
 * @access  Private (owner/admin)
 */
const inviteMember = asyncHandler(async (req, res) => {
  const team = await Team.findById(req.params.id);
  if (!team) throw ApiError.notFound('Team not found');

  const role = team.roleOf(req.user._id);
  if (!['owner', 'admin'].includes(role)) {
    throw ApiError.forbidden('Only the team owner or an admin can invite members');
  }

  const { email } = req.body;

  const invitedUser = await User.findOne({ email });
  if (invitedUser && team.isMember(invitedUser._id)) {
    throw ApiError.conflict('This user is already a member of the team');
  }

  const token = Team.generateInviteToken();
  team.invites.push({ email, token, invitedBy: req.user._id, status: 'pending' });
  await team.save();

  // If the invited user already has an account, notify them in-app in real time
  if (invitedUser) {
    await notify(req, {
      user: invitedUser._id,
      type: 'team_invite',
      message: `${req.user.name} invited you to join the team "${team.name}"`,
      team: team._id,
      triggeredBy: req.user._id,
    });
  }

  // In a production app this token would be emailed; we return it directly for this exercise
  new ApiResponse(200, { inviteToken: token }, 'Invitation created successfully').send(res);
});

/**
 * @route   POST /api/teams/:id/join
 * @desc    Accept a team invite using the invite token
 * @access  Private
 */
const acceptInvite = asyncHandler(async (req, res) => {
  const team = await Team.findById(req.params.id);
  if (!team) throw ApiError.notFound('Team not found');

  const { token } = req.body;
  const invite = team.invites.find(
    (i) => i.token === token && i.status === 'pending' && i.email === req.user.email
  );

  if (!invite) {
    throw ApiError.badRequest('Invalid or expired invite token');
  }

  if (team.isMember(req.user._id)) {
    throw ApiError.conflict('You are already a member of this team');
  }

  team.members.push({ user: req.user._id, role: 'member' });
  invite.status = 'accepted';
  await team.save();

  await notify(req, {
    user: team.owner,
    type: 'team_joined',
    message: `${req.user.name} joined the team "${team.name}"`,
    team: team._id,
    triggeredBy: req.user._id,
  });

  new ApiResponse(200, { team }, 'Joined team successfully').send(res);
});

/**
 * @route   DELETE /api/teams/:id/members/:userId
 * @desc    Remove a member from the team (owner/admin, or self-removal to leave)
 * @access  Private
 */
const removeMember = asyncHandler(async (req, res) => {
  const team = await Team.findById(req.params.id);
  if (!team) throw ApiError.notFound('Team not found');

  const { userId } = req.params;
  const requesterRole = team.roleOf(req.user._id);
  const isSelf = userId === req.user._id.toString();

  if (!isSelf && !['owner', 'admin'].includes(requesterRole)) {
    throw ApiError.forbidden('Only the team owner or an admin can remove members');
  }
  if (userId === team.owner.toString()) {
    throw ApiError.badRequest('The team owner cannot be removed. Transfer ownership or delete the team instead.');
  }

  team.members = team.members.filter((m) => m.user.toString() !== userId);
  await team.save();

  new ApiResponse(200, { team }, 'Member removed successfully').send(res);
});

/**
 * @route   GET /api/teams/:id/members
 * @desc    List members of a team
 * @access  Private
 */
const listMembers = asyncHandler(async (req, res) => {
  const team = await loadTeamOr404(req.params.id);
  if (!team.isMember(req.user._id)) {
    throw ApiError.forbidden('You are not a member of this team');
  }
  new ApiResponse(200, { members: team.members }).send(res);
});

module.exports = {
  createTeam,
  listTeams,
  getTeam,
  updateTeam,
  deleteTeam,
  inviteMember,
  acceptInvite,
  removeMember,
  listMembers,
};
