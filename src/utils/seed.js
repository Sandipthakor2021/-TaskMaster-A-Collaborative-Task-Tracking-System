/**
 * Seeds the database with demo data: two users, a team, and a few tasks.
 * Useful for quickly exploring the API after setup.
 *
 * Usage: npm run seed
 */
require('dotenv').config();
const connectDB = require('../config/db');
const User = require('../models/User');
const Team = require('../models/Team');
const Task = require('../models/Task');
const Comment = require('../models/Comment');
const Notification = require('../models/Notification');
const mongoose = require('mongoose');

async function seed() {
  await connectDB();

  // eslint-disable-next-line no-console
  console.log('[Seed] Clearing existing demo collections...');
  await Promise.all([
    User.deleteMany({}),
    Team.deleteMany({}),
    Task.deleteMany({}),
    Comment.deleteMany({}),
    Notification.deleteMany({}),
  ]);

  const alice = await User.create({
    name: 'Alice Chen',
    email: 'alice@example.com',
    password: 'password123',
    bio: 'Product manager who loves clean backlogs.',
  });

  const bob = await User.create({
    name: 'Bob Martinez',
    email: 'bob@example.com',
    password: 'password123',
    bio: 'Full-stack engineer.',
  });

  const team = await Team.create({
    name: 'Product Launch',
    description: 'Everything for the Q1 product launch.',
    owner: alice._id,
    members: [
      { user: alice._id, role: 'owner' },
      { user: bob._id, role: 'member' },
    ],
  });

  const task1 = await Task.create({
    title: 'Draft launch announcement blog post',
    description: 'Write a 500-word post announcing the new feature set.',
    status: 'in-progress',
    priority: 'high',
    dueDate: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000),
    team: team._id,
    assignee: bob._id,
    createdBy: alice._id,
  });

  const task2 = await Task.create({
    title: 'Finalize pricing page copy',
    description: 'Review pricing tiers with legal and finalize wording.',
    status: 'open',
    priority: 'medium',
    dueDate: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000),
    team: team._id,
    assignee: alice._id,
    createdBy: alice._id,
  });

  await Comment.create({
    task: task1._id,
    author: alice._id,
    text: 'Please include the new pricing tiers in the draft.',
  });

  await Notification.create({
    user: bob._id,
    type: 'task_assigned',
    message: `${alice.name} assigned you a task: "${task1.title}"`,
    task: task1._id,
    team: team._id,
    triggeredBy: alice._id,
  });

  // eslint-disable-next-line no-console
  console.log('[Seed] Done! Demo accounts:');
  // eslint-disable-next-line no-console
  console.log('  alice@example.com / password123 (team owner)');
  // eslint-disable-next-line no-console
  console.log('  bob@example.com / password123 (team member)');
  console.log(`  Team ID: ${team._id}`);
  console.log(`  Task IDs: ${task1._id}, ${task2._id}`);

  await mongoose.connection.close();
  process.exit(0);
}

seed().catch((err) => {
  // eslint-disable-next-line no-console
  console.error('[Seed] Failed:', err);
  process.exit(1);
});
