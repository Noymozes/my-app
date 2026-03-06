import { useState } from 'react';
import './App.css';
import FileUploader from './components/FileUploader';
import SliderControl from './components/SliderControl';
import { generateStyledText } from './utils/maskComposite';
import { analyzeStyle } from './utils/styleAnalyzer';

export default function App() {
  const [styleImage, setStyleImage] = useState(null);
  const [textImage, setTextImage]   = useState(null);
  const [sliders, setSliders] = useState({
    styleStrength:    75,
    textureScale:     50,
    edgePreservation: 80,
  });
  const [result, setResult]         = useState(null);
  const [status, setStatus]         = useState('ממתין לקלט');
  const [loading, setLoading]       = useState(false);
  const [analyzing, setAnalyzing]   = useState(false);
  const [error, setError]           = useState(null);
  const [whiteBg, setWhiteBg]       = useState(false);
  const [mode, setMode]             = useState('direct');
  const [styleAttrs, setStyleAttrs] = useState(null);

  const canGenerate = styleImage && textImage && !loading;

  function setSlider(key, val) {
    setSliders((prev) => ({ ...prev, [key]: val }));
  }

  // Auto-analyze when a style image is uploaded
  async function handleStyleImage(file) {
    setStyleImage(file);
    setStyleAttrs(null);
    setAnalyzing(true);
    setError(null);
    try {
      const attrs = await analyzeStyle(file, setStatus);
      setStyleAttrs(attrs);
      setStatus('ניתוח סגנון הושלם — מוכן ליצירה');
    } catch (err) {
      console.warn('Style analysis failed (will use direct mode):', err.message);
      setStatus('ניתוח סגנון נכשל — מצב ישיר זמין');
    } finally {
      setAnalyzing(false);
    }
  }

  async function handleGenerate() {
    if (!canGenerate) return;
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const { dataUrl, geometry } = await generateStyledText(
        textImage, styleImage, sliders, setStatus, mode, styleAttrs,
      );
      setResult(dataUrl);
      setStatus(`הושלם — ${geometry.outputW}x${geometry.outputH}px`);
    } catch (err) {
      console.error(err);
      const is429 = err.message?.includes('429');
      if (is429 && mode === 'gemini') {
        // Auto-fallback to direct clip
        setError(null);
        setStatus('Gemini AI לא זמין (מכסה חינמית) — עובר לחיתוך ישיר...');
        try {
          const { dataUrl, geometry } = await generateStyledText(
            textImage, styleImage, sliders, setStatus, 'direct', styleAttrs,
          );
          setResult(dataUrl);
          setStatus(`הושלם (חיתוך ישיר) — ${geometry.outputW}x${geometry.outputH}px | Gemini AI דורש חיוב`);
        } catch (err2) {
          setError(err2.message || 'שגיאה בעיבוד');
          setStatus('שגיאה');
        }
      } else {
        setError(err.message || 'שגיאה בעיבוד');
        setStatus('שגיאה');
      }
    } finally {
      setLoading(false);
    }
  }

  function downloadWhiteBg() {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0);
      const a = document.createElement('a');
      a.href = canvas.toDataURL('image/png');
      a.download = 'styled-text-white-bg.png';
      a.click();
    };
    img.src = result;
  }

  const statusDot = error ? 'error' : result ? 'active' : analyzing ? 'analyzing' : '';

  return (
    <div className="app">
      <header className="header">
        <h1>StyleText AI</h1>
        <span>|</span>
        <span>עיצוב טקסט עברי</span>
        <div style={{ marginRight: 'auto' }} />
        <div className="header-badge">
          <div className="header-badge-dot" />
          {mode === 'direct' ? 'חיתוך ישיר' : 'Gemini AI'}
        </div>
      </header>

      <main className="layout">
        {/* Right column — controls */}
        <section className="panel-controls">
          <div>
            <div className="section-label">תמונות קלט</div>
            <div className="uploaders">
              <FileUploader
                label="תמונת סגנון"
                hint="גרור או לחץ להעלאה"
                icon="🎨"
                onFile={handleStyleImage}
              />
              <FileUploader
                label="תמונת טקסט עברי"
                hint="טקסט שחור על רקע לבן"
                icon="א"
                onFile={setTextImage}
              />
            </div>
          </div>

          {/* Style analysis card */}
          {(analyzing || styleAttrs) && (
            <div className="style-card">
              <div className="section-label">
                {analyzing ? 'מנתח סגנון...' : 'ניתוח סגנון'}
              </div>
              {analyzing && <div className="style-card-loading"><span className="spinner dark" /></div>}
              {styleAttrs && (
                <div className="style-attrs">
                  <div className="style-attr-row">
                    <span className="style-attr-key">תקופה</span>
                    <span className="style-attr-val">{styleAttrs.era}</span>
                  </div>
                  <div className="style-attr-row">
                    <span className="style-attr-key">טיפוגרפיה</span>
                    <span className="style-attr-val">{styleAttrs.typography?.fontStyle}</span>
                  </div>
                  <div className="style-attr-row">
                    <span className="style-attr-key">עומק</span>
                    <span className="style-attr-val">{styleAttrs.depthEffects?.structure}</span>
                  </div>
                  <div className="style-attr-row">
                    <span className="style-attr-key">צל</span>
                    <span className="style-attr-val">{styleAttrs.shadow?.type}</span>
                  </div>
                  <div className="style-attr-row">
                    <span className="style-attr-key">צבעים</span>
                    <span className="style-attr-val">
                      {styleAttrs.colorPalette?.main}
                      {styleAttrs.colorPalette?.accents ? ` / ${styleAttrs.colorPalette.accents}` : ''}
                    </span>
                  </div>
                  <div className="style-attr-row">
                    <span className="style-attr-key">אווירה</span>
                    <span className="style-attr-val highlight">{styleAttrs.overallFeel}</span>
                  </div>
                  {styleAttrs.generationPrompt && (
                    <details className="style-prompt-details">
                      <summary>Generation Prompt</summary>
                      <p className="style-prompt-text">{styleAttrs.generationPrompt}</p>
                    </details>
                  )}
                </div>
              )}
            </div>
          )}

          <div>
            <div className="section-label">מצב עיבוד</div>
            <div className="mode-toggle">
              <button
                className={`mode-btn ${mode === 'direct' ? 'active' : ''}`}
                onClick={() => setMode('direct')}
              >
                <span className="mode-btn-icon">⚡</span>
                חיתוך ישיר
                <span className="mode-btn-sub">חינם ומיידי</span>
              </button>
              <button
                className={`mode-btn ${mode === 'gemini' ? 'active' : ''}`}
                onClick={() => setMode('gemini')}
              >
                <span className="mode-btn-icon">✨</span>
                Gemini AI
                <span className="mode-btn-sub">טקסטורה מותאמת</span>
              </button>
            </div>
          </div>

          <div>
            <div className="section-label">פרמטרים</div>
            <div className="sliders">
              <SliderControl
                label="עוצמת סגנון"
                value={sliders.styleStrength}
                onChange={(v) => setSlider('styleStrength', v)}
              />
              <SliderControl
                label="קנה מידה מרקם"
                value={sliders.textureScale}
                onChange={(v) => setSlider('textureScale', v)}
              />
              <SliderControl
                label="שמירת קצוות"
                value={sliders.edgePreservation}
                onChange={(v) => setSlider('edgePreservation', v)}
              />
            </div>
          </div>

          <button
            className="btn-generate"
            onClick={handleGenerate}
            disabled={!canGenerate}
          >
            {loading
              ? <><span className="spinner" />מעבד...</>
              : 'צור תמונה'
            }
          </button>
        </section>

        {/* Left column — preview */}
        <section className="panel-preview">
          <div className="preview-header">
            <div className="section-label">תצוגה מקדימה</div>
            {result && (
              <label className="preview-toggle">
                <input
                  type="checkbox"
                  checked={whiteBg}
                  onChange={(e) => setWhiteBg(e.target.checked)}
                />
                רקע לבן
              </label>
            )}
          </div>

          <div className={`preview-box ${whiteBg ? 'white-bg' : ''}`}>
            {result ? (
              <img src={result} alt="תוצאה" className="preview-result-img" />
            ) : (
              <div className="preview-placeholder">
                <div className="preview-placeholder-icon">✦</div>
                <div className="preview-placeholder-text">
                  התוצאה תופיע כאן
                </div>
              </div>
            )}
          </div>

          <div className="status-bar">
            <div className={`status-dot ${statusDot}`} />
            {error || status}
          </div>

          {result && (
            <div className="download-row">
              <a href={result} download="styled-text.png" className="btn-download">
                ↓ הורד שקוף
              </a>
              <button onClick={downloadWhiteBg} className="btn-download">
                ↓ הורד רקע לבן
              </button>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
