const express = require('express');
const cors = require('cors');
const path = require('path');
const { OpenAI } = require('openai');
const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());

// Serve static frontend files
app.use(express.static(path.join(__dirname, '../frontend')));

// Initialize OpenAI client if API key is provided
let openai;
if (process.env.OPENAI_API_KEY) {
  openai = new OpenAI({
    apiKey: process.env.OPENAI_API_KEY,
  });
} else {
  console.warn('Warning: OPENAI_API_KEY environment variable is not defined. AI features will fail.');
}

// Initialize Supabase client if URL and KEY are provided
let supabase;
if (process.env.SUPABASE_URL && process.env.SUPABASE_KEY) {
  supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_KEY);
} else {
  console.warn('Warning: SUPABASE_URL or SUPABASE_KEY environment variables are not defined. DB features will fail.');
}

// API endpoint for analysis
app.post('/api/analyze', async (req, res) => {
  const { text } = req.body;

  // 1. Validation for empty input (400 Bad Request)
  if (!text || typeof text !== 'string' || text.trim() === '') {
    return res.status(400).json({ error: '분석할 텍스트를 입력해 주세요.' });
  }

  // Check if OpenAI is initialized
  if (!openai) {
    return res.status(500).json({ error: 'OpenAI API 키가 설정되지 않았습니다.' });
  }

  try {
    // 2. OpenAI sentiment analysis call
    const completion = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [
        {
          role: 'system',
          content: `You are a sentiment analysis assistant. Carefully analyze the emotional tone of the provided text and return a JSON object with these exact keys:
- "sentiment": exactly one of "positive", "neutral", or "negative"
- "confidence": an integer from 0 to 100 that reflects HOW STRONGLY the text expresses that sentiment. Use the full range:
  * 90-100: extremely clear and intense emotion (e.g. "I absolutely love this! Best day ever!")
  * 70-89: clearly expressed sentiment with strong wording
  * 50-69: moderate sentiment, somewhat mixed or mild
  * 30-49: weak or ambiguous sentiment, hard to determine
  * 0-29: very ambiguous, near-neutral, or conflicting signals
- "reason": a concise explanation in Korean of the sentiment and why you chose that confidence score.

Do NOT always return 85. The confidence score MUST vary based on the actual emotional intensity of the text.`
        },
        {
          role: 'user',
          content: text
        }
      ],
      response_format: { type: 'json_object' }
    });

    const resultText = completion.choices[0].message.content;
    let result;
    try {
      result = JSON.parse(resultText);
    } catch (parseError) {
      console.error('Failed to parse OpenAI response:', resultText, parseError);
      return res.status(500).json({ error: 'AI 분석 결과 형식이 올바르지 않습니다.' });
    }

    // Ensure response fields are populated correctly
    const sentiment = result.sentiment || 'neutral';
    const confidence = typeof result.confidence === 'number' ? result.confidence : 50;
    const reason = result.reason || '분석 이유를 생성하지 못했습니다.';

    // Validate that sentiment is one of the three allowed values
    const allowedSentiments = ['positive', 'neutral', 'negative'];
    const finalSentiment = allowedSentiments.includes(sentiment) ? sentiment : 'neutral';

    // 3. Supabase database logging
    if (supabase) {
      const { error: dbError } = await supabase
        .from('emotion_logs')
        .insert([
          {
            text: text,
            sentiment: finalSentiment,
            confidence: confidence,
            reason: reason
          }
        ]);

      if (dbError) {
        console.error('Failed to save to Supabase:', dbError);
        // We still return the analysis result even if DB save fails, but log the error.
        // If strict requirement is to fail on DB write failure, we would error here.
        // Let's print the warning but succeed, or if DB is mandatory we can handle.
      }
    } else {
      console.warn('Database client not initialized. Log not saved.');
    }

    // 4. Return results
    return res.json({
      sentiment: finalSentiment,
      confidence: confidence,
      reason: reason
    });

  } catch (error) {
    console.error('Error during analysis:', error);
    
    // Check for rate limit error (429) from OpenAI
    if (error.status === 429) {
      return res.status(429).json({ error: '요청 한도를 초과했습니다. 잠시 후 다시 시도해 주세요.' });
    }

    return res.status(500).json({ error: '서버 분석 중 에러가 발생했습니다: ' + error.message });
  }
});

// Fallback for SPA routing / frontend homepage
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '../frontend/index.html'));
});

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
  });
}

module.exports = app;
