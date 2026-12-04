---
name: SOC 2 Compliance Validator
summary: Checks security controls against SOC 2, NIST 800-53, ISO 27001 and HIPAA concepts, lists the gaps and exports a scored report.
status: prototype
statusNote: Prototype built. TypeScript rebuild in progress.
stack: [Python, SQLite, HTML, CSS, JavaScript, TypeScript]
featured: true
order: 1
demo:
  kind: walkthrough
diagram:
  - label: Control assessment
    detail: The controls an organisation has in place
  - label: Framework mapping
    detail: SOC 2, NIST 800-53, ISO 27001, HIPAA
  - label: Gap finding
    detail: Controls that are missing or incomplete
  - label: Compliance score
  - label: Report
    detail: CSV or PDF export
links: []
todo:
  - GitHub link for the prototype and/or the TypeScript rebuild.
  - How is the compliance score calculated? One or two sentences for "How it works".
  - A sample report (CSV or PDF) or screenshots, so the demo slot can show a real sample run.
---

## The problem

<!-- TODO: In your own words: who is this for, and what is painful about checking compliance by hand? 2–3 sentences. -->

## What I built

A tool that assesses security controls against SOC 2, NIST 800-53, ISO 27001 and HIPAA concepts. It finds the gaps, calculates a compliance score and exports the results as a CSV or PDF report.

The prototype is written in Python, stores its data in SQLite and has a plain HTML, CSS and JavaScript front end. I'm now rebuilding it in TypeScript.

## How it works

Controls go in. Each one is mapped to the frameworks it relates to, gaps are listed, and a score is calculated from the result. Everything can be exported for a report.

<!-- TODO: explain how the score is calculated. -->

## What I'd do next

Finish the TypeScript rebuild.

<!-- TODO: anything else planned after the rebuild? -->
