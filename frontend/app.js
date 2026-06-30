document.addEventListener('DOMContentLoaded', () => {
  const textInput = document.getElementById('text-input');
  const charCount = document.getElementById('char-count');
  const analyzeBtn = document.getElementById('analyze-btn');
  const loader = analyzeBtn.querySelector('.loader');
  const btnText = analyzeBtn.querySelector('.btn-text');
  
  const spectralOrb = document.getElementById('spectral-orb');
  const sentimentIcon = document.getElementById('sentiment-icon');
  const sentimentText = document.getElementById('sentiment-text');
  const confidenceVal = document.getElementById('confidence-val');
  
  const resultCard = document.getElementById('result-card');
  const badgeSentiment = document.getElementById('badge-sentiment');
  const reasonText = document.getElementById('reason-text');
  const errorMessage = document.getElementById('error-message');

  // Character count validation
  textInput.addEventListener('input', () => {
    const len = textInput.value.length;
    charCount.textContent = `${len} / 1000`;
  });

  // Run analysis
  analyzeBtn.addEventListener('click', async () => {
    const text = textInput.value.trim();

    // 1. Client-side Validation
    if (!text) {
      showError('분석할 텍스트를 입력해 주세요.');
      return;
    }

    // Prepare UI state for loading
    setLoadingState(true);
    clearError();

    try {
      // 2. Fetch API Call
      const response = await fetch('/api/analyze', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ text })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || `서버 에러가 발생했습니다. (상태 코드: ${response.status})`);
      }

      // 3. Render analysis results
      updateOrb(data.sentiment, data.confidence);
      updateResultCard(data.sentiment, data.reason);

    } catch (err) {
      console.error(err);
      showError(err.message || '네트워크 오류가 발생했습니다.');
      resetOrbToDefault();
    } finally {
      setLoadingState(false);
    }
  });

  // UI state management helper functions
  function setLoadingState(isLoading) {
    if (isLoading) {
      analyzeBtn.disabled = true;
      textInput.disabled = true;
      loader.classList.remove('hidden');
      btnText.textContent = '분석 중...';
    } else {
      analyzeBtn.disabled = false;
      textInput.disabled = false;
      loader.classList.add('hidden');
      btnText.textContent = '분석 실행';
    }
  }

  function updateOrb(sentiment, confidence) {
    // Reset classes
    spectralOrb.className = 'orb';
    
    // Add current class
    spectralOrb.classList.add(sentiment);

    // Update orb text
    if (sentiment === 'positive') {
      sentimentIcon.textContent = '▲';
      sentimentText.textContent = '긍정';
    } else if (sentiment === 'negative') {
      sentimentIcon.textContent = '▼';
      sentimentText.textContent = '부정';
    } else {
      sentimentIcon.textContent = '■';
      sentimentText.textContent = '중립';
    }
    
    confidenceVal.textContent = `${confidence}%`;
  }

  function updateResultCard(sentiment, reason) {
    resultCard.classList.remove('hidden');
    
    // Reset badge classes
    badgeSentiment.className = 'badge';
    badgeSentiment.classList.add(sentiment);
    
    // Set badge text
    if (sentiment === 'positive') {
      badgeSentiment.textContent = '긍정';
    } else if (sentiment === 'negative') {
      badgeSentiment.textContent = '부정';
    } else {
      badgeSentiment.textContent = '중립';
    }

    reasonText.textContent = reason;
  }

  function resetOrbToDefault() {
    spectralOrb.className = 'orb neutral';
    sentimentIcon.textContent = '✦';
    sentimentText.textContent = '대기 중';
    confidenceVal.textContent = '- %';
  }

  function showError(msg) {
    errorMessage.textContent = msg;
    errorMessage.classList.remove('hidden');
    resultCard.classList.add('hidden');
  }

  function clearError() {
    errorMessage.textContent = '';
    errorMessage.classList.add('hidden');
  }
});
