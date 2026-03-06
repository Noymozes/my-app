import { useState, useRef } from 'react';

export default function FileUploader({ label, hint, icon, onFile }) {
  const [preview, setPreview] = useState(null);
  const [dragover, setDragover] = useState(false);
  const inputRef = useRef(null);

  function handleFile(file) {
    if (!file) return;
    if (preview) URL.revokeObjectURL(preview);
    setPreview(URL.createObjectURL(file));
    onFile(file);
  }

  return (
    <div
      className={`uploader ${preview ? 'has-file' : ''} ${dragover ? 'dragover' : ''}`}
      onDragOver={(e) => { e.preventDefault(); setDragover(true); }}
      onDragLeave={() => setDragover(false)}
      onDrop={(e) => { e.preventDefault(); setDragover(false); handleFile(e.dataTransfer.files[0]); }}
    >
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        onChange={(e) => handleFile(e.target.files[0])}
      />
      <div className="uploader-icon">{icon}</div>
      <div className="uploader-title">{label}</div>
      <div className="uploader-hint">{preview ? 'לחץ להחלפה' : hint}</div>
      {preview && <img src={preview} alt="" className="uploader-preview-img" />}
    </div>
  );
}
