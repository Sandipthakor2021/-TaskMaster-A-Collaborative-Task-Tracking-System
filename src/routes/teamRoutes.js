const express = require('express');
const {
  createTeam,
  listTeams,
  getTeam,
  updateTeam,
  deleteTeam,
  inviteMember,
  acceptInvite,
  removeMember,
  listMembers,
} = require('../controllers/teamController');
const { protect } = require('../middleware/auth');
const validate = require('../middleware/validate');
const {
  createTeamSchema,
  updateTeamSchema,
  inviteMemberSchema,
  acceptInviteSchema,
  teamIdParamSchema,
  removeMemberParamSchema,
} = require('../validators/teamValidator');

const router = express.Router();

router.use(protect);

router.post('/', validate(createTeamSchema), createTeam);
router.get('/', listTeams);
router.get('/:id', validate(teamIdParamSchema), getTeam);
router.put('/:id', validate(updateTeamSchema), updateTeam);
router.delete('/:id', validate(teamIdParamSchema), deleteTeam);

router.get('/:id/members', validate(teamIdParamSchema), listMembers);
router.post('/:id/invite', validate(inviteMemberSchema), inviteMember);
router.post('/:id/join', validate(acceptInviteSchema), acceptInvite);
router.delete('/:id/members/:userId', validate(removeMemberParamSchema), removeMember);

module.exports = router;
