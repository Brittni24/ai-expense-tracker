<h1 align="center">AI Expense Tracker</h1>

<p align="center">
  <strong>An Event-Driven, AI-Powered Expense &amp; Receipt Tracking System</strong>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/React-19-20232A?style=flat-square&logo=react&logoColor=61DAFB" alt="React 19" />
  <img src="https://img.shields.io/badge/Vite-8-646CFF?style=flat-square&logo=vite&logoColor=white" alt="Vite" />
  <img src="https://img.shields.io/badge/Supabase-Postgres_%26_Webhooks-3ECF8E?style=flat-square&logo=supabase&logoColor=white" alt="Supabase" />
  <img src="https://img.shields.io/badge/n8n-Workflow_Automation-EA4B71?style=flat-square&logo=n8n&logoColor=white" alt="n8n" />
  <img src="https://img.shields.io/badge/Google-Gemini_AI-4285F4?style=flat-square&logo=googlegemini&logoColor=white" alt="Google Gemini AI" />
</p>

<p align="center">
  <img src="./docs/app-preview.png" alt="AI Expense Tracker Dashboard" width="100%" />
</p>

---

## Overview

**AI Expense Tracker** is a full-stack, event-driven expense management application that eliminates manual data entry. Users can type expenses in plain natural language (e.g., *"Coffee at Starbucks, $6.50"*) or receive receipt emails in Gmail, and an autonomous **n8n + Google Gemini** pipeline automatically extracts structured financial data (merchant, amount, currency, date, category, description, and confidence score) and updates the database in real time.

### Key Highlights

- **Natural-Language Expense Entry**: Submit unstructured text from a responsive, mobile-first React UI.
- **Automated Email Receipt Ingestion**: A Gmail trigger polls incoming receipts and feeds them into the exact same AI extraction pipeline.
- **Event-Driven Architecture**: The frontend never calls the LLM directly. Inserting a `pending` row in Supabase fires a **Database Webhook** that triggers n8n asynchronously.
- **Structured AI Extraction & Validation**: Google Gemini parses raw text into strict JSON, validated and normalized by an n8n Code node before updating the original row.
- **Confidence & Review Flagging**: Ambiguous or incomplete entries are automatically flagged as `needs_review` instead of guessing missing values.
- **Mobile-First Responsive UI**: Native transaction cards on mobile (`< 768px`) and a full tabular dashboard with status filtering and search on desktop (`>= 768px`).

---

## System Architecture

```text
MANUAL EXPENSE FLOW
===================
1. User types expense ("Coffee at Starbucks, $6.50")
          │
          ▼
   [ React Frontend ]
          │  (Supabase JS Client: INSERT row, status: "pending")
          ▼
   [ Supabase Postgres: public.expenses ]
          │  (Database Webhook fires on INSERT)
          ▼
   [ n8n Webhook Trigger ] ──► [ Google Gemini AI ] ──► [ Code Parser ]
                                                               │
                                                               ▼
   [ React Frontend ] ◄── (Auto-sync every 4s) ── [ Supabase Update Row ]


EMAIL RECEIPT FLOW
==================
   [ Gmail Inbox ] ──► [ n8n Gmail Trigger ] ──► [ Get Message ] ──► [ Supabase Create Row ]
                                                                           │
                                            (Fires the same INSERT Webhook)┘
```

---

## n8n AI Agent Workflow

The complete, importable n8n workflow is included in [`n8n/ai-expense-tracker-workflow.json`](./n8n/ai-expense-tracker-workflow.json). It consists of two decoupled branches:

1. **AI Processing Branch**: `Supabase Expense Webhook` (POST) → `Message a model` (Google Gemini) → `Parse Gemini Result` (JavaScript validation) → `Update a row` (Supabase).
2. **Email Ingestion Branch**: `Gmail Trigger` → `Get a message` → `Create a row` (inserts `source: "email"`, `status: "pending"`, which triggers the AI branch via the Supabase `INSERT` webhook).

<p align="center">
  <img src="./docs/n8n-workflow.png" alt="n8n AI Expense Tracker Workflow" width="100%" />
</p>

<details>
<summary><strong>View Live Execution Runs (AI Branch &amp; Gmail Branch)</strong></summary>
<br />
<p><strong>AI Extraction Run (Webhook → Gemini → Code Parser → Supabase Update)</strong></p>
<img src="./docs/n8n-execution-ai.jpg" alt="n8n AI Branch Execution" width="100%" />
<br /><br />
<p><strong>Gmail Ingestion Run (Gmail Trigger → Get Message → Supabase Create Row)</strong></p>
<img src="./docs/n8n-execution-gmail.jpg" alt="n8n Gmail Branch Execution" width="100%" />
</details>

---

## Project Structure

```text
.
├── docs/
│   ├── app-preview.png                    # Dashboard UI screenshot
│   ├── n8n-workflow.png                   # n8n workflow canvas
│   ├── n8n-execution-ai.jpg               # Successful AI extraction run
│   └── n8n-execution-gmail.jpg            # Successful Gmail ingestion run
├── n8n/
│   └── ai-expense-tracker-workflow.json   # Exported n8n workflow (ready to import)
├── supabase/
│   └── schema.sql                         # Postgres table schema & RLS policies
├── public/
├── src/
│   ├── App.jsx                            # Main React dashboard & mobile card views
│   ├── App.css                            # Mobile-first responsive styles
│   ├── index.css                          # Global styles & scrollbar polish
│   └── supabase.js                        # Supabase client & env validation
├── .env.example                           # Environment variable template
└── package.json
```

---

## Getting Started

### Prerequisites

- **Node.js** (v18+)
- A **Supabase** project ([supabase.com](https://supabase.com/))
- An **n8n** instance ([n8n.io](https://n8n.io/))
- A **Google AI Studio** API key for Gemini ([aistudio.google.com](https://aistudio.google.com/))
- *(Optional)* A **Gmail** account for email receipt ingestion

### 1. Set Up Supabase

1. Create a new Supabase project.
2. Open **SQL Editor → New Query** and run the contents of [`supabase/schema.sql`](./supabase/schema.sql) to create the `public.expenses` table and Row Level Security (RLS) policies.
3. From **Project Settings → API Keys**, copy your **Project URL** and **Publishable / anon key**.

### 2. Import the n8n Workflow

1. In n8n, create a new workflow and select **Import from File**, then choose [`n8n/ai-expense-tracker-workflow.json`](./n8n/ai-expense-tracker-workflow.json).
2. Connect your **Google Gemini**, **Supabase**, and *(optional)* **Gmail** credentials to their respective nodes.
3. Update the `projectRef` in the two Supabase nodes (`Update a row` and `Create a row`) to match your Supabase project ID.
4. Copy the **Production URL** from the `Supabase Expense Webhook` node (`https://YOUR-N8N-HOST/webhook/expense-input`).
5. Activate/Publish the workflow.
6. In Supabase, go to **Database → Webhooks → Create Webhook**:
   - Table: `public.expenses`
   - Event: `INSERT` only
   - Method: `POST`
   - URL: Paste your n8n Production Webhook URL.

### 3. Run the React Frontend

```bash
# Install dependencies
npm install

# Create your local environment file
cp .env.example .env
```

Add your Supabase credentials to `.env`:

```env
VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_SUPABASE_PUBLISHABLE_KEY
```

Start the development server:

```bash
npm run dev
```

Open [http://localhost:5173](http://localhost:5173) and try submitting `"Coffee at Starbucks, $6.50"`.

---

## Security Notes

- `.env` is gitignored so API keys are never committed.
- Only the public/anon Supabase key is used in the browser; privileged Supabase and Gemini credentials stay inside n8n.
- The included RLS policies in `supabase/schema.sql` allow anonymous `SELECT` and `INSERT` for demo purposes. For a multi-user production app, enable **Supabase Auth**, add a `user_id` column, and scope RLS policies to `auth.uid() = user_id`.
