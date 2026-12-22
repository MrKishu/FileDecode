# FileDecode

**Understand your PDF documents with detailed AI-powered explanations.**

FileDecode is a web application that uses Google's Gemini AI to turn PDF documents into clear, detailed, and structured explanations.

Instead of giving only a short summary, FileDecode breaks down the document into sections and explains its important ideas, terms, details, examples, and findings.

## Features

- **PDF Upload:** Upload PDF documents for analysis.
- **Detailed Explanations:** Get section-wise explanations of the document.
- **OCR Support:** Read text from scanned PDF pages.
- **Important Terms:** Identify and explain key terms.
- **Content Verification:** Run checks for missing topics and unsupported claims.
- **Copy Report:** Copy the complete generated report directly from the website.
- **Simple Interface:** Read the generated explanation in a clean, organised format.

## Technology Stack

| Technology | Purpose |
|---|---|
| Python | Main programming language |
| Flask | Backend web framework |
| Google Gemini API | AI-powered document explanation |
| PyMuPDF | PDF text extraction |
| HTML | Web page structure |
| CSS | Website styling |
| JavaScript | Frontend functionality |

## Project Structure

```text
FileDecode/
│
├── app.py
├── core.py
├── requirements.txt
├── vercel.json
├── .env.example
├── .gitignore
│
└── public/
    ├── index.html
    ├── 1.css
    └── app.js
```

## Getting Started

### 1. Clone the repository

```bash
git clone YOUR_GITHUB_REPOSITORY_URL
cd FileDecode
```

### 2. Create a virtual environment

```bash
python -m venv .venv
```

Activate it on Windows:

```powershell
.venv\Scripts\Activate.ps1
```

### 3. Install dependencies

```bash
python -m pip install -r requirements.txt
```

### 4. Configure environment variables

Create a `.env` file in the project root.

Add your Gemini API key:

```env
GEMINI_API_KEY=your_gemini_api_key
GEMINI_MODEL=your_supported_gemini_model
```

Get your API key from [Google AI Studio](https://aistudio.google.com/).

**Important:** Never upload your actual `.env` file or API key to GitHub.

### 5. Run the application

```bash
python app.py
```

Open your browser and visit:

```text
http://127.0.0.1:5000
```

## Upload Limits

- Maximum file size: 10 MB.
- Maximum PDF pages: 150.

Processing time may vary depending on document length, scanned pages, and API availability.

## Environment Variables

| Variable | Description |
|---|---|
| `GEMINI_API_KEY` | Google Gemini API key |
| `GEMINI_MODEL` | Gemini model used for analysis |

## Security

- Keep API keys private.
- Do not commit `.env` files.
- Use `.env.example` to show required environment variables without exposing secrets.

## Future Improvements

- Support for Word, Excel, and PowerPoint documents.
- Improved document layout and table extraction.
- More detailed content verification.
- Better handling of large and complex documents.

## Author

Developed as a personal project to make understanding long PDF documents easier through AI.

---

**FileDecode**  
*Turn documents into clear explanations.*
