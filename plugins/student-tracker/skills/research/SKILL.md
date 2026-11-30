---
name: research
description: Online research on one Trainee's situation; nothing personal goes to the web ("תחקור את המצב של <שם>").
argument-hint: "<שם החניך> [נושא]"
allowed-tools: Agent, ArtifactData, Bash(student-tracker-store *), Bash(date *), Read, Write, ToolSearch, mcp__claude-in-chrome__tabs_context_mcp, mcp__claude-in-chrome__tabs_create_mcp, mcp__claude-in-chrome__navigate, mcp__claude-in-chrome__javascript_tool, mcp__claude-in-chrome__tabs_close_mcp, WebSearch, WebFetch
model: opus
disable-model-invocation: true
metadata:
  plugin: student-tracker
---

The `student-tracker:tracker` skill's instructions, loaded here (don't call the Skill tool):

!`student-tracker-store --data "${CLAUDE_PLUGIN_DATA}" boot research --tracker`

Follow them for this request:

תחקור את המצב של $ARGUMENTS ותמצא מקורות טובים ברשת
