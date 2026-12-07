# Prompts

One folder per job, one file per version: `prompts/{job}/v{N}.md`.

- The header sets `effort`, `max_tokens` and the output `schema` (a file in `schemas/`).
- The body is the system prompt. It must not change between calls of the same job, so it can be cached.
  Everything that changes (the set, the student's data) goes in the user message, built by code.
- To change a prompt, add `v{N+1}.md`. The version used is stored with each result
  (`sets.prompt_version`, `practice_sessions.prompt_version`, `ai_calls.prompt_version`).
- Force an older version with `PROMPT_VERSION_<JOB>=1` (dots become underscores, e.g. `PROMPT_VERSION_LESSON_ANALYZE`).
- Student names never appear in user messages: code replaces them with S1, S2... (app/pseudonym.py).
