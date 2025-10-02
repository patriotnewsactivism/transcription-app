// Import necessary modules
const express = require('express');
const serverless = require('serverless-http');
const cors = require('cors');
const multer = require('multer');
const dotenv = require('dotenv');
const { YoutubeTranscript } = require('youtube-transcript');
const axios = require('axios');
const FormData = require('form-data');

// Load environment variables
dotenv.config();

// --- Initialize Express App ---
const app = express();

// --- Middleware ---
app.use(cors());
app.use(express.json());

const storage = multer.memoryStorage();
const upload = multer({ storage: storage });

// It's good practice to use an Express Router when wrapping with serverless-http
const router = express.Router();


// --- REAL Transcription Functions ---

const openAIWhisper = async (file) => {
    // ... (same as your existing openAIWhisper function)
    if (!process.env.OPENAI_API_KEY) {
        throw new Error("OpenAI API key is not set in the .env file.");
    }
    console.log(`[Real] Transcribing ${file.originalname} with OpenAI Whisper...`);

    const formData = new FormData();
    formData.append('file', file.buffer, file.originalname);
    formData.append('model', 'whisper-1');

    try {
        const response = await axios.post('https://api.openai.com/v1/audio/transcriptions', formData, {
            headers: {
                'Authorization': `Bearer ${process.env.OPENAI_API_KEY}`,
                ...formData.getHeaders()
            }
        });
        return response.data.text;
    } catch (error) {
        console.error('Error calling OpenAI Whisper API:', error.response ? error.response.data : error.message);
        throw new Error("Failed to transcribe with OpenAI Whisper.");
    }
};

const youtubeExtractor = async (url) => {
    // ... (same as your existing youtubeExtractor function)
    try {
        console.log(`[Real] Extracting transcript from YouTube URL: ${url}`);
        const transcriptItems = await YoutubeTranscript.fetchTranscript(url);
        if (!transcriptItems || transcriptItems.length === 0) {
            throw new Error("No transcript available for this YouTube video.");
        }
        return transcriptItems.map(item => item.text).join(' ');
    } catch (error) {
        console.error(`Error fetching YouTube transcript: ${error.message}`);
        throw new Error("Could not get transcript. The video may be private or have captions disabled.");
    }
};

// --- Mock Services for any remaining functions ---
const mockElevateAI = async (file) => { /* ... same as before ... */ return `mock transcript`; };
const mockAssemblyAI = async (file) => { /* ... same as before ... */ return `mock transcript`; };


// --- API Endpoints (attached to the router) ---

router.post('/transcribe/file', upload.single('files'), async (req, res) => {
    if (!req.file) return res.status(400).json({ message: 'No file uploaded.' });
    
    const { service } = req.body;
    let transcript = '';
    try {
        switch (service) {
            case 'elevateai': transcript = await mockElevateAI(req.file); break;
            case 'assemblyai': transcript = await mockAssemblyAI(req.file); break;
            case 'openai':
            default: transcript = await openAIWhisper(req.file); break;
        }
        res.status(200).json({ transcript });
    } catch (e) {
        res.status(500).json({ message: e.message });
    }
});

router.post('/transcribe/youtube', async (req, res) => {
    const { url } = req.body;
    if (!url) return res.status(400).json({ message: 'YouTube URL is required.' });

    try {
        const transcript = await youtubeExtractor(url);
        res.status(200).json({ transcript });
    } catch (e) {
        res.status(500).json({ message: e.message });
    }
});

// --- Wire up the router to the app ---
// The path '/api/' is important and should match the `from` in your netlify.toml
app.use('/api/', router);

// --- Export the handler for Netlify ---
// This is the new entry point for the serverless function
module.exports.handler = serverless(app);
