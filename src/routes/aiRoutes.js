const express = require('express');
const { generateDescription } = require('../controllers/aiController');
const { protect } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { generateDescriptionSchema } = require('../validators/aiValidator');

const router = express.Router();

router.use(protect);

router.post('/generate-description', validate(generateDescriptionSchema), generateDescription);

module.exports = router;
