import React, { useState, useCallback } from 'react';

// --- Helper Components ---

const FileIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="h-10 w-10 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
    </svg>
);

const YoutubeIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="h-10 w-10 text-red-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
);


// --- Main App Component ---

export default function App() {
    const [inputType, setInputType] = useState('file');
    const [files, setFiles] = useState([]);
    const [youtubeUrl, setYoutubeUrl] = useState('');
    const [isDragging, setIsDragging] = useState(false);

    const transcribeItem = async (item) => {
        // Update status to 'transcribing' immediately
        setFiles(currentFiles => currentFiles.map(f => f.id === item.id ? { ...f, status: 'transcribing' } : f));

        try {
            let response;
            if (item.type === 'file') {
                const formData = new FormData();
                formData.append('files', item.file);
                // Auto-select service based on file size
                const fileSizeMB = item.file.size / 1024 / 1024;
                let service = 'openai';
                if (fileSizeMB > 25 && fileSizeMB <= 450) {
                    service = 'elevateai';
                } else if (fileSizeMB > 450) {
                    service = 'assemblyai';
                }
                formData.append('service', service);
                
                response = await fetch('/api/transcribe/file', {
                    method: 'POST',
                    body: formData,
                });
            } else { // YouTube URL
                response = await fetch('/api/transcribe/youtube', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ url: item.url }),
                });
            }
            
            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(errorData.message || `HTTP error! status: ${response.status}`);
            }

            const result = await response.json();

            // Create a downloadable blob from the transcript text
            const blob = new Blob([result.transcript], { type: 'text/plain' });
            const downloadUrl = URL.createObjectURL(blob);

            // Update file status to 'complete' with results
            setFiles(currentFiles => currentFiles.map(f => f.id === item.id ? { ...f, status: 'complete', transcript: result.transcript, downloadUrl } : f));

        } catch (error) {
            console.error("Transcription failed:", error);
            setFiles(currentFiles => currentFiles.map(f => f.id === item.id ? { ...f, status: 'error', error: error.message } : f));
        }
    };

    const handleFileChange = (e) => {
        const selectedFiles = Array.from(e.target.files);
        const newFileItems = selectedFiles.map(file => ({
            id: Date.now() + Math.random(),
            file: file,
            name: file.name,
            status: 'pending',
            type: 'file',
            error: null,
            downloadUrl: null
        }));
        setFiles(prev => [...prev, ...newFileItems]);
    };

    const handleDrop = (e) => {
        e.preventDefault();
        e.stopPropagation();
        setIsDragging(false);
        const droppedFiles = Array.from(e.dataTransfer.files);
        const newFileItems = droppedFiles
            .filter(file => file.type.startsWith('audio/') || file.type.startsWith('video/'))
            .map(file => ({
                id: Date.now() + Math.random(),
                file: file,
                name: file.name,
                status: 'pending',
                type: 'file',
                error: null,
                downloadUrl: null
            }));
        setFiles(prev => [...prev, ...newFileItems]);
    };

    const handleDragEvents = (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (e.type === "dragenter" || e.type === "dragover") {
            setIsDragging(true);
        } else if (e.type === "dragleave") {
            setIsDragging(false);
        }
    };
    
    const handleStartTranscription = () => {
        if (inputType === 'file') {
            files.filter(f => f.status === 'pending').forEach(file => transcribeItem(file));
        } else if (youtubeUrl) {
            const youtubeItem = {
                id: Date.now(),
                url: youtubeUrl,
                name: youtubeUrl,
                status: 'pending',
                type: 'youtube',
                error: null,
                downloadUrl: null
            };
            setFiles(prev => [youtubeItem, ...prev]);
            transcribeItem(youtubeItem);
            setYoutubeUrl(''); // Clear input after adding
        }
    };

    const renderStatus = (file) => {
        switch (file.status) {
            case 'transcribing': return <div className="w-4 h-4 border-2 border-blue-500 border-t-transparent rounded-full animate-spin"></div>;
            case 'complete': return <span className="text-green-500">✓</span>;
            case 'error': return <span className="text-red-500">✗</span>;
            default: return null;
        }
    };

    return (
        <div className="bg-gray-50 min-h-screen font-sans p-4 sm:p-8 flex items-center justify-center">
            <div className="w-full max-w-3xl bg-white rounded-2xl shadow-lg p-6 sm:p-8 space-y-6">
                <header className="text-center">
                    <h1 className="text-3xl sm:text-4xl font-bold text-gray-800">🎙️ Multi-Service Transcription</h1>
                    <p className="text-gray-500 mt-2">Upload audio/video or paste a YouTube URL to get started.</p>
                </header>

                <div className="bg-gray-100 rounded-xl p-4 flex justify-center space-x-2">
                    <button onClick={() => setInputType('file')} className={`px-6 py-2 rounded-lg font-semibold transition ${inputType === 'file' ? 'bg-blue-600 text-white shadow-md' : 'bg-white text-gray-700'}`}>File Upload</button>
                    <button onClick={() => setInputType('youtube')} className={`px-6 py-2 rounded-lg font-semibold transition ${inputType === 'youtube' ? 'bg-red-500 text-white shadow-md' : 'bg-white text-gray-700'}`}>YouTube URL</button>
                </div>

                {inputType === 'file' && (
                    <div
                        onDrop={handleDrop}
                        onDragOver={handleDragEvents}
                        onDragEnter={handleDragEvents}
                        onDragLeave={handleDragEvents}
                        className={`border-4 border-dashed rounded-2xl p-8 text-center transition-colors ${isDragging ? 'border-blue-500 bg-blue-50' : 'border-gray-300 bg-white'}`}
                    >
                        <FileIcon />
                        <p className="mt-4 text-lg font-semibold text-gray-700">Drag & drop files here</p>
                        <p className="text-gray-500">or</p>
                        <label htmlFor="file-upload" className="mt-2 inline-block cursor-pointer bg-blue-100 text-blue-700 font-semibold px-4 py-2 rounded-lg hover:bg-blue-200 transition">
                            Browse Files
                        </label>
                        <input id="file-upload" type="file" multiple onChange={handleFileChange} className="hidden" accept="audio/*,video/*" />
                    </div>
                )}
                
                {inputType === 'youtube' && (
                    <div className="flex flex-col items-center">
                        <YoutubeIcon />
                        <p className="mt-4 text-lg font-semibold text-gray-700">Enter a YouTube Video URL</p>
                        <input
                            type="text"
                            value={youtubeUrl}
                            onChange={(e) => setYoutubeUrl(e.target.value)}
                            placeholder="https://www.youtube.com/watch?v=..."
                            className="mt-2 w-full max-w-md p-3 border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-red-500 transition"
                        />
                    </div>
                )}

                <div className="space-y-3">
                    {files.map((file) => (
                        <div key={file.id} className="bg-gray-50 p-3 rounded-lg flex items-center justify-between">
                            <div className="flex items-center space-x-3 overflow-hidden">
                                {file.type === 'file' ? <FileIcon /> : <YoutubeIcon />}
                                <div className="flex-1 min-w-0">
                                    <p className="font-semibold text-gray-800 truncate">{file.name}</p>
                                    {file.status === 'error' && <p className="text-sm text-red-600 truncate">{file.error}</p>}
                                </div>
                            </div>
                            <div className="flex items-center space-x-4">
                                {renderStatus(file)}
                                {file.status === 'complete' && (
                                    <a href={file.downloadUrl} download={`${file.name.split('.')[0]}.txt`} className="text-blue-600 hover:underline font-semibold">Download</a>
                                )}
                            </div>
                        </div>
                    ))}
                </div>

                {((inputType === 'file' && files.length > 0) || (inputType === 'youtube' && youtubeUrl)) && (
                     <button onClick={handleStartTranscription} className="w-full bg-green-600 text-white font-bold py-4 rounded-lg text-lg hover:bg-green-700 transition shadow-lg disabled:bg-gray-400">
                        Start Transcription
                    </button>
                )}
            </div>
        </div>
    );
}
