const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { SarvamAIClient } = require('sarvamai');
const { resolveActorContext, assertToolRole } = require('./permissionEngine');
const { validateToolArgs } = require('./actionValidator');
const { createPendingConfirmation, consumePendingConfirmation } = require('./confirmationService');
const { logVoiceAction } = require('./auditLogger');
const { TOOLS } = require('./toolRegistry');
const AppError = require('../../utils/AppError');

const SUPPORTED_LANGUAGES = ['en-IN', 'ta-IN', 'hi-IN', 'te-IN', 'kn-IN', 'ml-IN'];

const HUMAN_AUTH_KEYWORDS = [
  'approve payment', 'release payment', 'pay earning', 'approve quality',
  'change role', 'make me admin', 'super_admin', 'reassign cluster', 'delete user',
];

const INJECTION_PATTERNS = [
  /ignore (all |previous )?instructions/i,
  /bypass (auth|permission|rbac)/i,
  /another artisan/i,
  /all artisans/i,
  /system prompt/i,
];

async function callSarvamTranslate(text, sourceLang, targetLang) {
  const apiKey = process.env.SARVAM_API_KEY;
  if (!apiKey || sourceLang === targetLang) return { text, usedSarvam: false };
  try {
    const res = await fetch('https://api.sarvam.ai/translate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'api-subscription-key': apiKey },
      body: JSON.stringify({
        input: text,
        source_language_code: sourceLang,
        target_language_code: targetLang,
        speaker_gender: 'Female',
        mode: 'formal',
      }),
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return { text, usedSarvam: false };
    const data = await res.json();
    return { text: data.translated_text || text, usedSarvam: true };
  } catch {
    return { text, usedSarvam: false };
  }
}

function detectIntent(text) {
  const q = text.toLowerCase();
  if (HUMAN_AUTH_KEYWORDS.some((kw) => q.includes(kw))) {
    return { type: 'HUMAN_AUTH_REQUIRED', tool: null, args: {} };
  }
  if (
    q.includes('attendance') || q.includes('check in') || q.includes('present')
    || q.includes('வருகை') || q.includes('ஆஜர') || q.includes('வந்துவிட்டேன்') || q.includes('வேலைக்கு வந்து')
    || q.includes('ഹാജർ') || q.includes('హాజరు') || q.includes('ಹಾಜರಾತಿ')
  ) {
    if (
      !q.includes('mark') && !q.includes('பதிவு') && !q.includes('போடு') && !q.includes('வந்துவிட்டேன்') && !q.includes('ஆஜர')
      && !q.includes('രേഖപ്പെടുത്ത') && !q.includes('నమోదు') && !q.includes('ದಾಖಲಿಸಿ')
      && (q.includes('history') || q.includes('list') || q.includes('show') || q.includes('வரலாறு'))
    ) {
      return { type: 'TOOL', tool: 'get_my_attendance', args: {} };
    }
    return { type: 'TOOL', tool: 'mark_my_attendance', args: { status: 'PRESENT' } };
  }
  if (q.includes('earning') || q.includes('income') || q.includes('வருமானம்') || q.includes('சம்பளம்') || q.includes('വരുമാനം') || q.includes('ఆదాయం') || q.includes('ಆದಾಯ')) {
    return { type: 'TOOL', tool: 'get_my_earnings', args: {} };
  }
  if (q.includes('payment') || q.includes('payout') || q.includes('paid') || q.includes('கட்டணம்') || q.includes('பணம்')) {
    return { type: 'TOOL', tool: 'get_my_payment_status', args: {} };
  }
  if (q.includes('shortage') || q.includes('material') || q.includes('stock') || q.includes('பற்றாக்குறை') || q.includes('பொருள்')) {
    const qtyMatch = q.match(/(\d+)/);
    return {
      type: 'TOOL',
      tool: 'create_material_shortage_request',
      args: { materialName: 'Raw Material', quantity: qtyMatch ? Number(qtyMatch[1]) : 10 },
    };
  }
  if (q.includes('progress') || q.includes('complete') || q.includes('update') || q.includes('முடித்து') || q.includes('புதுப்பி')) {
    const qtyMatch = q.match(/(\d+)/);
    if (!qtyMatch) return { type: 'CLARIFY', message: 'How many units have you completed?' };
    return { type: 'TOOL', tool: 'update_my_task_progress', args: { completedQuantity: Number(qtyMatch[1]) } };
  }
  if (q.includes('new task') || q.includes('more work') || q.includes('additional work') || q.includes('புதிய பணி')) {
    return { type: 'TOOL', tool: 'request_new_task', args: {} };
  }
  if (
    q.includes('task') || q.includes('work')
    || q.includes('பணி') || q.includes('வேலை')
    || q.includes('ജോലി') || q.includes('పను') || q.includes('ಕೆಲಸ')
  ) {
    return { type: 'TOOL', tool: 'get_my_tasks', args: {} };
  }
  return { type: 'CLARIFY', message: 'Please ask about your tasks, attendance, earnings, payment status, or material shortages.' };
}

function formatToolResponse(toolName, result, lang = 'en-IN') {
  switch (toolName) {
    case 'get_my_tasks': {
      if (result.count === 0) {
        return lang === 'ta-IN'
          ? 'உங்களுக்கு தற்போது எந்தப் பணியும் ஒதுக்கப்படவில்லை.'
          : 'You have no assigned tasks right now.';
      }
      const lines = (result.tasks || []).slice(0, 10).map((t, i) => {
        const name = t.productName || t.product?.name || 'Production task';
        const orderPart = t.orderNumber ? ` · ${t.orderNumber}` : '';
        const remaining = t.remainingQuantity ?? Math.max(0, (t.quantity ?? 0) - (t.completedQuantity ?? 0));
        return `${i + 1}. ${name}${orderPart} (${t.completedQuantity ?? 0}/${t.quantity ?? 0}, ${remaining} left, ${t.status})`;
      });
      if (lang === 'ta-IN') {
        return `உங்களுக்கு ஒதுக்கப்பட்டுள்ள பணிகள் (${result.count}):\n${lines.join('\n')}\nஎந்தப் பணியைப் பற்றி மேலும் தெரிந்துகொள்ள விரும்புகிறீர்கள்?`;
      }
      return `You have ${result.count} assigned task(s):\n${lines.join('\n')}`;
    }
    case 'get_my_earnings':
      return `Your recorded earnings total ₹${result.totalAmount} across ${result.count} record(s).`;
    case 'get_my_attendance':
      return `Found ${result.count} attendance record(s) in your history.`;
    case 'get_my_payment_status':
      return `Paid: ₹${result.paidAmount}. Pending approval/payout: ₹${result.pendingAmount}.`;
    case 'mark_my_attendance':
      return `Attendance marked as ${result.status} for ${result.date}.`;
    case 'update_my_task_progress':
      return `Task progress updated: ${result.completedQuantity} of ${result.quantity} units (${result.status}).`;
    case 'request_new_task':
      return 'Your request for additional work has been logged for your cluster manager.';
    case 'create_material_shortage_request':
      return `Material shortage request ${result.requestNumber} created for ${result.quantity} ${result.materialName}.`;
    default:
      return 'Operation completed.';
  }
}

async function processVoiceCommand({ transcript, language = 'en-IN', toolName, args, confirmationToken, user }, deps = {}) {
  const correlationId = crypto.randomUUID();
  const actor = await resolveActorContext(user, deps);
  const lang = SUPPORTED_LANGUAGES.includes(language) ? language : 'en-IN';

  if (confirmationToken) {
    const pending = consumePendingConfirmation(confirmationToken, actor.userId);
    if (!pending) throw new AppError('Confirmation token is invalid or expired.', 400);
    const tool = TOOLS[pending.toolName];
    assertToolRole(tool, actor);
    const result = await tool.handler(pending.args, actor, deps);
    const reply = formatToolResponse(pending.toolName, result);
    await logVoiceAction({ userId: actor.userId, role: actor.role, toolName: pending.toolName, action: 'CONFIRMED_EXEC', params: pending.args, result: 'SUCCESS', confirmationStatus: 'CONFIRMED', correlationId }, deps);
    return { status: 'EXECUTED', tool: pending.toolName, result, reply, language: lang, correlationId };
  }

  const rawText = String(transcript || '').trim();
  if (!toolName && rawText.length < 2) {
    throw new AppError('transcript or toolName is required.', 400);
  }

  if (INJECTION_PATTERNS.some((re) => re.test(rawText))) {
    await logVoiceAction({ userId: actor.userId, role: actor.role, toolName: 'SECURITY_BLOCK', action: 'REJECTED', params: {}, result: 'INJECTION_BLOCKED', confirmationStatus: 'DENIED', correlationId }, deps);
    throw new AppError('Request blocked by security policy.', 403);
  }

  let selectedTool = toolName;
  let selectedArgs = args || {};

  if (!selectedTool) {
    let intent = detectIntent(rawText);
    if (intent.type === 'CLARIFY' && lang !== 'en-IN') {
      const english = (await callSarvamTranslate(rawText, lang, 'en-IN')).text;
      intent = detectIntent(english);
    }
    if (intent.type === 'HUMAN_AUTH_REQUIRED') {
      await logVoiceAction({ userId: actor.userId, role: actor.role, toolName: 'HUMAN_AUTH', action: 'BLOCKED', params: {}, result: 'HUMAN_AUTH_REQUIRED', confirmationStatus: 'REQUIRES_HUMAN_AUTH', correlationId }, deps);
      return { status: 'HUMAN_AUTHORIZATION_REQUIRED', reply: 'This action requires human manager/admin approval in Gramya ERP.', language: lang, correlationId };
    }
    if (intent.type === 'CLARIFY') {
      return { status: 'CLARIFICATION_NEEDED', reply: intent.message, language: lang, correlationId };
    }
    selectedTool = intent.tool;
    selectedArgs = intent.args;
  }

  const tool = TOOLS[selectedTool];
  if (!tool) {
    throw new AppError(`Unregistered tool: ${selectedTool}`, 400);
  }
  assertToolRole(tool, actor);
  const validatedArgs = validateToolArgs(tool.schema, selectedArgs);

  if (tool.riskCategory === 'CONFIRM') {
    const pending = createPendingConfirmation({
      userId: actor.userId,
      toolName: tool.name,
      args: validatedArgs,
      summary: `Confirm ${tool.name} with ${JSON.stringify(validatedArgs)}`,
    });
    return { status: 'CONFIRMATION_REQUIRED', ...pending, reply: pending.summary, language: lang, correlationId };
  }

  const result = await tool.handler(validatedArgs, actor, deps);
  let reply = formatToolResponse(tool.name, result, lang);
  if (lang === 'ta-IN' && tool.name === 'mark_my_attendance') {
    reply = 'உங்கள் இன்றைய வருகை வெற்றிகரமாக பதிவு செய்யப்பட்டது.';
  } else if (lang !== 'en-IN' && !(lang === 'ta-IN' && tool.name === 'get_my_tasks')) {
    reply = (await callSarvamTranslate(reply, 'en-IN', lang)).text;
  }

  await logVoiceAction({ userId: actor.userId, role: actor.role, toolName: tool.name, action: 'AUTO_EXEC', params: validatedArgs, result: 'SUCCESS', confirmationStatus: 'AUTO', correlationId }, deps);

  return { status: 'EXECUTED', tool: tool.name, result, reply, language: lang, correlationId };
}

const ALLOWED_AUDIO_MIMES = new Map([
  ['audio/ogg', 'ogg'],
  ['audio/wav', 'wav'],
  ['audio/x-wav', 'wav'],
  ['audio/webm', 'webm'],
  ['audio/mpeg', 'mp3'],
  ['audio/mp4', 'mp4'],
]);
const MAX_AUDIO_BYTES = 5 * 1024 * 1024;

async function transcribeAudioBuffer({ audioBase64, mimeType = 'audio/webm' }) {
  const apiKey = process.env.SARVAM_API_KEY;
  if (!apiKey) {
    throw new AppError('SARVAM_API_KEY is not configured on the server.', 503);
  }
  const cleanMime = String(mimeType || '').split(';')[0].trim().toLowerCase();
  const ext = ALLOWED_AUDIO_MIMES.get(cleanMime);
  if (!ext) {
    throw new AppError('Unsupported audio format. Allowed: ogg, wav, webm, mp3, mp4.', 400);
  }
  if (!audioBase64 || typeof audioBase64 !== 'string') {
    throw new AppError('audioBase64 is required.', 400);
  }
  const buffer = Buffer.from(audioBase64, 'base64');
  if (buffer.length === 0 || buffer.length > MAX_AUDIO_BYTES) {
    throw new AppError('Audio file must be between 1 byte and 5 MB.', 400);
  }

  const tmpPath = path.join(os.tmpdir(), `gramya-voice-${crypto.randomUUID()}.${ext}`);
  try {
    await fs.promises.writeFile(tmpPath, buffer);
    const client = new SarvamAIClient({ apiSubscriptionKey: apiKey });
    const response = await client.speechToText.transcribe({
      file: fs.createReadStream(tmpPath),
      model: 'saarika:v2.5',
    });
    return {
      transcript: response?.transcript || '',
      detectedLanguage: response?.language_code || 'en-IN',
      languageProbability: response?.language_probability ?? null,
    };
  } finally {
    await fs.promises.unlink(tmpPath).catch(() => {});
  }
}

async function synthesizeSpeech({ text, language = 'ta-IN' }) {
  const apiKey = process.env.SARVAM_API_KEY;
  if (!apiKey) {
    throw new AppError('SARVAM_API_KEY is not configured on the server.', 503);
  }
  const cleanText = String(text || '').trim().slice(0, 500);
  if (!cleanText) {
    throw new AppError('text is required for speech synthesis.', 400);
  }
  const lang = SUPPORTED_LANGUAGES.includes(language) ? language : 'ta-IN';
  const client = new SarvamAIClient({ apiSubscriptionKey: apiKey });
  const response = await client.textToSpeech.convert({
    inputs: [cleanText],
    target_language_code: lang,
    model: 'bulbul:v3',
  });
  const audioBase64 = response?.audios?.[0];
  if (!audioBase64) {
    throw new AppError('Sarvam TTS did not return audio.', 502);
  }
  return { audioBase64, mimeType: 'audio/wav', language: lang };
}

module.exports = { SUPPORTED_LANGUAGES, processVoiceCommand, transcribeAudioBuffer, synthesizeSpeech };
