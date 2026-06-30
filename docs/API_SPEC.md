# API_SPEC

POST /api/analyze

Request
{
 "text":"..."
}

Response
{
 "sentiment":"positive|neutral|negative",
 "confidence":95,
 "reason":"..."
}

Errors
400 빈 입력
429 Rate Limit
500 서버 오류
