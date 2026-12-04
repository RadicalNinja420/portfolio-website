---
name: "Friday: local-first AI workspace"
summary: A chat workspace for local language models. It runs only on localhost, with models served by Ollama.
status: built
stack: [React, Vite, Express, Ollama]
featured: true
order: 2
demo:
  kind: walkthrough
diagram:
  - label: Browser interface
    detail: React + Vite
  - label: Local server
    detail: Express, on localhost only
  - label: Local models
    detail: Ollama
links: []
todo:
  - GitHub link, if the code is public.
  - Screenshots or a short screen recording for the walkthrough.
  - Which models have you run with it?
---

## The problem

<!-- TODO: In your own words: why build a local-only AI workspace instead of using a hosted chat app? 2–3 sentences. -->

## What I built

A local-first AI workspace. It has a React and Vite front end, an Express server and uses Ollama to run models. It only runs on localhost.

It supports:

- streaming chat
- choosing which model to use
- branching a conversation, comparing branches and merging them safely
- themes
- a built-in terminal
- diagnostics and recovery

## How it works

The browser talks to the Express server on localhost. The server passes requests to Ollama, which runs the models on the same machine, and streams the replies back.

## What I'd do next

<!-- TODO: what would you add or change next? -->
