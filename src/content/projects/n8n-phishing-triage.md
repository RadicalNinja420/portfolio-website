---
name: n8n Phishing Triage Pipeline
summary: A planned self-hosted pipeline that pulls indicators out of reported emails, enriches them, scores them and groups related emails into campaigns.
status: planned
stack: [n8n, Postgres, Ollama, Docker]
order: 5
demo:
  kind: none
diagram:
  - label: Reported email
  - label: Extract indicators
  - label: Enrich
    detail: VirusTotal, AbuseIPDB
  - label: Score
    detail: Rule-based score, LLM explanation
  - label: Group into campaigns
  - label: Alert
    detail: Telegram
links: []
todo:
  - Evaluation results on the labelled public samples, once run.
  - When this exists, add n8n, Docker and Postgres to skills.json with this project as evidence.
---

## The plan

A phishing triage pipeline built with n8n, Postgres and Ollama, running in Docker.

It will pull indicators out of each email and enrich them through VirusTotal and AbuseIPDB. A rule-based score decides the risk, and a local LLM explains it in plain words. Related emails are grouped into campaigns, and alerts go to Telegram.

I'll evaluate it on labelled public phishing samples and publish the results here.
