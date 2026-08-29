const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');
const ApiResponse = require('../utils/ApiResponse');
const config = require('../config');

/**
 * @route   POST /api/ai/generate-description
 * @desc    Given a short task title/prompt, generate a fuller task description
 *          using a generative AI model (Anthropic Claude). Optional extension —
 *          returns a clear 503 if no API key is configured, rather than failing task creation.
 * @access  Private
 * @body    { prompt: string, context?: string }
 */
const generateDescription = asyncHandler(async (req, res) => {
  const { prompt, context } = req.body;

  if (!prompt || typeof prompt !== 'string' || !prompt.trim()) {
    throw ApiError.badRequest('A "prompt" (task title or short description) is required');
  }

  if (!config.ai.anthropicApiKey) {
    throw new ApiError(
      503,
      'AI description generation is not configured. Set ANTHROPIC_API_KEY in your environment to enable this feature.'
    );
  }

  const systemPrompt =
    'You are an assistant that writes clear, actionable task descriptions for a team task-tracking app. ' +
    'Given a short task title or idea, write a concise task description (2-4 sentences) covering the goal, ' +
    'and where useful, suggested sub-steps or acceptance criteria as a short bullet list. ' +
    'Do not include a title or heading, just the description body. Keep it under 150 words.';

  const userMessage = context
    ? `Task title/idea: "${prompt}"\nAdditional context: ${context}`
    : `Task title/idea: "${prompt}"`;

  let response;
  try {
    response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': config.ai.anthropicApiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: config.ai.anthropicModel,
        max_tokens: 400,
        system: systemPrompt,
        messages: [{ role: 'user', content: userMessage }],
      }),
    });
  } catch (err) {
    throw ApiError.internal('Failed to reach the AI service. Please try again later.');
  }

  if (!response.ok) {
    const errBody = await response.text().catch(() => '');
    // eslint-disable-next-line no-console
    console.error('[AI] Anthropic API error:', response.status, errBody);
    throw ApiError.internal('The AI service returned an error. Please try again later.');
  }

  const data = await response.json();
  const generatedText = (data.content || [])
    .filter((block) => block.type === 'text')
    .map((block) => block.text)
    .join('\n')
    .trim();

  if (!generatedText) {
    throw ApiError.internal('The AI service did not return any content.');
  }

  new ApiResponse(200, { description: generatedText }, 'Description generated successfully').send(res);
});

module.exports = { generateDescription };
