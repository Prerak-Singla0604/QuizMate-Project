This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://github.com/vercel/next.js/tree/canary/packages/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.js`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

## Generate questions from a PDF (RAG)

Teachers can upload study material and generate questions grounded in it.

1. The PDF text is extracted page by page with Gemini.
2. Each page is split into overlapping chunks and embedded with `gemini-embedding-2` (768 dimensions).
3. Chunks are stored in MongoDB and searched with Atlas Vector Search for the requested topic.
4. Gemini writes questions from the retrieved chunks only. Malformed questions and invalid page references are discarded, and the teacher reviews each question before adding it.

### Setup

Requires Node.js 22.12 or newer.

Add to `.env.local`:

```
MONGODB_URI=<MongoDB Atlas connection string>
GEMINI_API_KEY=<your key>
# optional
GEMINI_MODEL=gemini-3.5-flash-lite
GEMINI_EMBEDDING_MODEL=gemini-embedding-2
```

Create the vector index once (requires MongoDB Atlas):

```bash
npm run rag:index
```

Then run `npm run dev`, open a quiz's add-questions page and choose **Generate From PDF**.

### Tests

```bash
npm test
```

### Limits

- PDFs up to 4 MB and 300 chunks.
- Very long PDFs can exceed the model's output limit during text extraction; split them.
- Changing the embedding model requires uploading documents again.
