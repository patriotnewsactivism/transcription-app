// Import necessary modules
const express = require('express');
const cors = require('cors');
const multer = require('multer');
const dotenv = require('dotenv');
const { YoutubeTranscript } = require('youtube-transcript'); // <-- ADDED FOR REAL YOUTUBE TRANSCRIPTS

// Load environment variables from .env file
dotenv.config();

// --- Initialize Express App ---
const app = express();
const PORT = process.env.PORT || 3001;

// --- Middleware ---
app.use(cors());
app.use(express.json());

const storage = multer.memoryStorage();
const upload = multer({ storage: storage });

// --- Mock Transcription Services (for files) ---
// We will replace these in the next steps
const mockElevateAI = async (file) => {
    console.log(`[Mock] Transcribing ${file.originalname} with ElevateAI...`);
    await new Promise(resolve => setTimeout(resolve, 3000));
    return `This is a high-accuracy mock transcript for ${file.originalname} from ElevateAI.`;
};

const mockAssemblyAI = async (file) => {
    console.log(`[Mock] Transcribing ${file.originalname} with AssemblyAI...`);
    await new Promise(resolve => setTimeout(resolve, 5000));
    return `This is a mock transcript for the large file ${file.originalname} from AssemblyAI, with speaker diarization.`;
};

const mockOpenAIWhisper = async (file) => {
    console.log(`[Mock] Transcribing ${file.originalname} with OpenAI Whisper...`);
    await new Promise(resolve => setTimeout(resolve, 1500));
    return `This is a quick mock transcript for ${file.originalname} from OpenAI Whisper.`;
};

// --- REAL YouTube Transcript Extractor ---
const youtubeExtractor = async (url) => {
    try {
        console.log(`[Real] Extracting transcript from YouTube URL: ${url}`);
        const transcriptItems = await YoutubeTranscript.fetchTranscript(url);
        if (!transcriptItems || transcriptItems.length === 0) {
            throw new Error("No transcript available for this YouTube video.");
        }
        // Combine all the text parts into a single string
        return transcriptItems.map(item => item.text).join(' ');
    } catch (error) {
        console.error(`Error fetching YouTube transcript: ${error.message}`);
        // Provide a user-friendly error message to the front-end
        throw new Error("Could not get transcript. The video may be private or have captions disabled.");
    }
};


// --- API Endpoints ---

app.get('/api/health', (req, res) => {
    res.status(200).json({ status: 'ok', message: 'Server is running' });
});

app.post('/api/transcribe/file', upload.single('files'), async (req, res) => {
    if (!req.file) {
        return res.status(400).json({ message: 'No file uploaded.' });
    }

    const { service } = req.body;
    const file = req.file;
    let transcript = '';
    let error = null;

    console.log(`Received file: ${file.originalname}, Service: ${service}`);

    try {
        switch (service) {
            case 'elevateai':
                transcript = await mockElevateAI(file);
                break;
            case 'assemblyai':
                transcript = await mockAssemblyAI(file);
                break;
            case 'openai':
            default:
                transcript = await mockOpenAIWhisper(file);
        }
    } catch (e) {
        console.error("Transcription failed:", e);
        error = e.message;
    }
    
    if (error) {
         return res.status(500).json({ message: error });
    }

    res.status(200).json({ transcript });
});

app.post('/api/transcribe/youtube', async (req, res) => {
    const { url } = req.body;
    if (!url) {
        return res.status(400).json({ message: 'YouTube URL is required.' });
    }
    
    try {
        // --- THIS NOW CALLS THE REAL FUNCTION ---
        const transcript = await youtubeExtractor(url);
        res.status(200).json({ transcript });
    } catch (e) {
        console.error("YouTube transcription failed:", e);
        res.status(500).json({ message: e.message });
    }
});

app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).send('Something broke!');
});

app.listen(PORT, () => {
    console.log(`🚀 Server is listening on http://localhost:${PORT}`);
    if (!process.env.ELEVATEAI_API_KEY) {
        console.warn('⚠️ WARNING: ELEVATEAI_API_KEY is not set in the .env file.');
    }
});

