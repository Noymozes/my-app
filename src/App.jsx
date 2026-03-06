import { useState } from 'react';
import './App.css';
import FileUploader from './components/FileUploader';
import { generateStyledText } from './utils/maskComposite';
import { analyzeStyle } from './utils/styleAnalyzer';

export default function App() {
  const [styleImage, setStyleImage] = useState(null);
  const [textImage, setTextImage]   = useState(null);
  const [result, setResult]         = useState(null);
  const [status, setStatus]         = useState('ממתין לקלט');
  const [loading, setLoading]       = useState(false);
  const [analyzing, setAnalyzing]   = useState(false);
  const [error, setError]           = useState(null);
  const [whiteBg, setWhiteBg]       = useState(false);
  const [styleAttrs, setStyleAttrs] = useState(null);

  const canGenerate = styleImage && textImage && styleAttrs && !loading && !analyzing;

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
      console.error('Style analysis failed:', err);
      setError('ניתוח סגנון נכשל — נסה שוב');
      setStatus('שגיאה בניתוח');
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
        textImage, styleAttrs, setStatus,
      );
      setResult(dataUrl);
      setStatus(`הושלם — ${geometry.outputW}x${geometry.outputH}px`);
    } catch (err) {
      console.error(err);
      setError(err.message || 'שגיאה בעיבוד');
      setStatus('שגיאה');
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
          Gemini
        </div>
      </header>

      <main className="layout">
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

          {analyzing && (
            <div className="analysis-status">
              <span className="spinner dark" />
              מנתח סגנון...
            </div>
          )}

          {styleAttrs && !analyzing && (
            <div className="analysis-status ready">
              ✓ סגנון זוהה: {styleAttrs.overallStyle || 'מוכן'}
            </div>
          )}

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
                ↓ הורד PNG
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
