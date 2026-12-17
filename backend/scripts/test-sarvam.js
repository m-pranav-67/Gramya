require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { SarvamAIClient } = require('sarvamai');

async function main() {
  const apiKey = process.env.SARVAM_API_KEY;
  if (!apiKey) {
    console.error('ERROR: SARVAM_API_KEY is not set in backend/.env');
    process.exit(1);
  }

  const audioPath = process.argv[2];
  if (!audioPath) {
    console.error('Usage: node scripts/test-sarvam.js <path-to-audio-file>');
    process.exit(1);
  }

  const resolvedPath = path.resolve(audioPath);
  if (!fs.existsSync(resolvedPath)) {
    console.error(`ERROR: Audio file not found at ${resolvedPath}`);
    process.exit(1);
  }

  const client = new SarvamAIClient({ apiSubscriptionKey: apiKey });
  const response = await client.speechToText.transcribe({
    file: fs.createReadStream(resolvedPath),
    model: 'saarika:v2.5',
  });

  console.log('Sarvam Speech-to-Text Response:');
  console.log(JSON.stringify(response, null, 2));
}

main().catch((err) => {
  console.error('Sarvam API Error:', err?.message || err);
  process.exit(1);
});
