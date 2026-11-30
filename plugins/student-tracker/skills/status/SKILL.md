---
name: status
description: Team status: who needs a Talk, who is declining, shared weaknesses ("מה המצב").
argument-hint: ""
allowed-tools: Agent, ArtifactData, Bash(student-tracker-store *), Bash(date *), Read, Write, ToolSearch, mcp__claude-in-chrome__tabs_context_mcp, mcp__claude-in-chrome__tabs_create_mcp, mcp__claude-in-chrome__navigate, mcp__claude-in-chrome__javascript_tool, mcp__claude-in-chrome__tabs_close_mcp
model: sonnet
disable-model-invocation: true
metadata:
  plugin: student-tracker
---

The `student-tracker:tracker` skill's instructions, loaded here (don't call the Skill tool):

!`student-tracker-store --data "${CLAUDE_PLUGIN_DATA}" boot status --tracker`

Follow them for this request:

מה המצב בצוות? $ARGUMENTS
