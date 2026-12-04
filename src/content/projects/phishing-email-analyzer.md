---
name: Phishing Email Analyzer
summary: Runs in the browser. Checks an email's authentication, sender, links and attachments, gives a 0–100 risk score and maps it to MITRE ATT&CK.
status: in-progress
featured: true
order: 3
demo:
  kind: placeholder
  note: The live analyzer will run here, in your browser, once it's ready.
diagram:
  - label: Email in
    detail: Headers and body
  - label: Authentication
    detail: SPF, DKIM, DMARC
  - label: Sender checks
    detail: Spoofing and lookalike domains
  - label: Content checks
    detail: Links and attachments
  - label: Result
    detail: 0–100 risk score, ATT&CK T1566
links: []
todo:
  - Stack (language, framework) once settled.
  - Embed the analyzer as the live demo when it's ready, and change demo.kind to "live".
  - GitHub link.
---

## The problem

<!-- TODO: In your own words: why this tool? Who is it for? 2–3 sentences. -->

## What I'm building

An email analyzer that runs entirely in the browser. It checks SPF, DKIM and DMARC results, looks for sender spoofing and lookalike domains, and inspects links and attachments.

It gives each email a risk score from 0 to 100 and maps what it finds to MITRE ATT&CK technique T1566 (Phishing).

## How it works

<!-- TODO: how are the checks weighted into the 0–100 score? -->

## What I'd do next

<!-- TODO -->
