# Legend Open Quest - Cowork Automation Prompts

This document contains AI prompts designed to automate common project tasks using Cowork. Each prompt can be customized with project-specific details.

---

## Content Creation Prompts

### Prompt: Generate Quest Dialogue

**Use Case:** Create NPC dialogue and quest descriptions

```
Create an engaging quest dialogue for Legend Open Quest.

Quest Details:
- Quest Name: [QUEST_NAME]
- NPC: [NPC_NAME]
- Setting: [LOCATION]
- Quest Type: [DELIVERY/COMBAT/EXPLORATION/PUZZLE]
- Reward: [REWARD_TYPE]

Requirements:
- Write natural-sounding dialogue that fits the game's tone
- Include quest briefing, dialogue options (if branching), and completion dialogue
- Make it 150-300 words
- Add personality and motivation to the NPC's dialogue
- Include any story context needed to understand the quest
```

### Prompt: Write Game Lore Entry

**Use Case:** Develop world-building content and lore documents

```
Write a lore entry for the Legend Open Quest world.

Topic: [LORE_TOPIC]
Historical Period: [TIME_PERIOD]
Civilization/Culture: [GROUP_NAME]
Length: [BRIEF/MEDIUM/DETAILED]

Guidelines:
- Write in an encyclopedic or narrative style appropriate for the game
- Include relevant historical context and connections to other lore
- Maintain consistency with established world-building
- Suggest how this lore could appear in-game (item descriptions, NPC dialogue, environmental storytelling)
- Format with clear headings and structure
```

### Prompt: Create Item Descriptions

**Use Case:** Write item lore and gameplay descriptions

```
Create item descriptions for Legend Open Quest.

Items to describe:
1. Item: [NAME], Type: [WEAPON/ARMOR/CONSUMABLE/QUEST_ITEM]
2. Item: [NAME], Type: [WEAPON/ARMOR/CONSUMABLE/QUEST_ITEM]

For each item, provide:
- Short flavor text (1-2 sentences): Brief, atmospheric description
- In-game description: How it works mechanically
- Lore: Background story or origin
- Game stats: Base damage/defense/effects (if applicable)

Tone: [TONE - SERIOUS/MYSTICAL/HUMOROUS/etc]
```

---

## Documentation Prompts

### Prompt: Update Features Documentation

**Use Case:** Keep feature documentation current with development

```
Update the Legend Open Quest documentation for a new feature.

Feature Name: [FEATURE_NAME]
Category: [GAMEPLAY/UI/SYSTEM/MULTIPLAYER]
Status: [NEW/UPDATED/MODIFIED]

Provide:
1. Feature Overview: What does it do?
2. How to Use: Step-by-step for players
3. Technical Details: How it works internally
4. Known Issues: Any bugs or limitations
5. Related Features: What connects to this
6. Balance Notes: Any gameplay balance considerations

Documentation should be clear enough for both players and developers to understand.
```

### Prompt: Create Level Design Documentation

**Use Case:** Document level layouts, encounter design, and progression

```
Create design documentation for a game level in Legend Open Quest.

Level Details:
- Name: [LEVEL_NAME]
- Theme: [THEME/SETTING]
- Target Player Level: [LEVEL_RANGE]
- Estimated Duration: [TIME]
- Primary Objectives: [LIST]

Document:
1. Level Layout: Describe structure and key areas
2. Encounter Design: Enemy placements and difficulty curve
3. Environmental Hazards: Dangers and how to overcome them
4. Puzzle Elements: Any puzzles and solutions
5. Loot Locations: Where valuable items are found
6. Story Integration: How this level connects to the narrative
7. Visual Notes: Mood, color palette, key landmarks
8. Progression: How players advance through the level
```

### Prompt: Write Technical Specifications

**Use Case:** Document technical systems and implementation details

```
Create technical specifications for [SYSTEM_NAME] in Legend Open Quest.

System: [SYSTEM_NAME]
Category: [COMBAT/PROGRESSION/INVENTORY/NETWORK/etc]

Include:
1. System Overview: High-level description
2. Architecture: How components interact
3. Data Structures: Key data types and format
4. Algorithms: Core logic and calculations
5. Performance Considerations: Optimization notes
6. Edge Cases: Special scenarios to handle
7. API Reference: Functions/methods and parameters
8. Integration Points: How it connects to other systems
9. Testing Strategy: How to validate the system
10. Future Improvements: Potential enhancements
```

---

## Code and Technical Prompts

### Prompt: Code Review and Feedback

**Use Case:** Get feedback on code implementation

```
Please review this code for Legend Open Quest:

[PASTE CODE HERE]

Evaluate:
1. Code quality: Readability, structure, best practices
2. Performance: Any optimization opportunities
3. Bug risk: Potential issues or edge cases
4. Style compliance: Adherence to STYLE_GUIDE.md
5. Maintainability: Is it clear and easy to modify?
6. Testing: What should be tested?

Provide:
- Specific improvement suggestions
- Refactoring recommendations
- Risk assessment
- Praise for what's working well
```

### Prompt: Debug Game Behavior

**Use Case:** Troubleshoot gameplay or technical issues

```
Help debug an issue in Legend Open Quest:

Issue Description: [DESCRIBE PROBLEM]
Steps to Reproduce:
1. [STEP_1]
2. [STEP_2]
3. [STEP_3]

Expected Behavior: [WHAT_SHOULD_HAPPEN]
Actual Behavior: [WHAT_HAPPENS_INSTEAD]
Error Messages: [ANY_ERRORS]

Context:
- Game Engine: [ENGINE]
- Platform: [PLATFORM]
- Affected Systems: [SYSTEMS]
- Related Code: [CODE_SECTION or FILES]

Please:
1. Identify likely causes
2. Suggest debugging steps
3. Propose fixes
4. Recommend testing approach
```

---

## Design and Creative Prompts

### Prompt: Enemy Design

**Use Case:** Create enemy types and encounter designs

```
Design an enemy type for Legend Open Quest.

Specifications:
- Name: [ENEMY_NAME]
- Theme: [THEME/TYPE]
- Environment: [WHERE_IT_APPEARS]
- Difficulty: [EASY/MEDIUM/HARD]
- Role in Combat: [RANGED/MELEE/SUPPORT/TANK/etc]

Include:
1. Visual Description: Appearance and silhouette
2. Behavior: Combat tactics and patterns
3. Stats: Health, damage, defense, speed
4. Attacks: Special abilities and attack patterns
5. Loot: What it drops when defeated
6. Placement Strategy: Where to encounter it
7. Difficulty Scaling: How it changes at higher levels
8. Relationship to Story: Thematic connection to game world
```

### Prompt: UI/UX Design Review

**Use Case:** Evaluate and improve user interface designs

```
Review the [UI_ELEMENT] design for Legend Open Quest.

Current State: [DESCRIBE_CURRENT_DESIGN]
Purpose: [WHAT_IT_DOES]
Target Users: [WHO_USES_IT]
Platforms: [WHERE_IT_APPEARS]

Evaluate:
1. Usability: Is it intuitive?
2. Visual Hierarchy: Are priorities clear?
3. Consistency: Does it match game aesthetic?
4. Accessibility: Can all players use it?
5. Performance: Any technical concerns?
6. Information Density: Is it overwhelming or unclear?

Provide:
- Design improvements with reasoning
- Alternative layouts to consider
- Specific UI element suggestions
- Accessibility recommendations
```

### Prompt: Balance Analysis

**Use Case:** Analyze and suggest balance changes

```
Analyze game balance for Legend Open Quest.

Focus Area: [ABILITIES/ITEMS/ENEMIES/PROGRESSION]
Current State: [DESCRIBE_CURRENT_STATE]
Problem: [WHAT_SEEMS_UNBALANCED]
Data: [RELEVANT_STATS_OR_METRICS]

Consider:
1. Player feedback and pain points
2. Usage statistics (if available)
3. Power level compared to alternatives
4. Impact on progression and difficulty
5. Interaction with other systems

Provide:
- Root cause analysis
- Specific balance adjustment suggestions
- Expected impact on gameplay
- Testing recommendations
- Monitoring metrics to track changes
```

---

## Project Management Prompts

### Prompt: Create Sprint Tasks

**Use Case:** Break down features into actionable sprint tasks

```
Create sprint tasks for Legend Open Quest feature development.

Feature: [FEATURE_NAME]
Sprint Duration: [1-4 WEEKS]
Team Size: [NUMBER_OF_DEVELOPERS]
Priority: [HIGH/MEDIUM/LOW]

Feature Description: [BRIEF_OVERVIEW]
Acceptance Criteria:
- [CRITERION_1]
- [CRITERION_2]
- [CRITERION_3]

Generate:
1. Task breakdown into 1-2 day workable chunks
2. Dependencies between tasks
3. Estimated effort for each task
4. Testing requirements
5. Integration points
6. Risk mitigation for each task
7. Suggested team assignments
```

### Prompt: Generate Bug Report Template

**Use Case:** Create comprehensive bug reports

```
Create a bug report for Legend Open Quest.

Bug: [SHORT_DESCRIPTION]
Severity: [CRITICAL/HIGH/MEDIUM/LOW]
Platform: [PLATFORM]
Reproducibility: [ALWAYS/OFTEN/RARELY]

Details:
- Steps to Reproduce: [STEPS]
- Expected Result: [WHAT_SHOULD_HAPPEN]
- Actual Result: [WHAT_HAPPENS]
- Screenshots/Video: [LINKS_IF_AVAILABLE]

Environment:
- Game Version: [VERSION]
- System Specs: [SPECS]
- Mods/Custom Content: [YES/NO]

Affected Systems: [SYSTEMS]
First Observed: [VERSION_OR_DATE]
Workaround: [IF_AVAILABLE]
```

---

## General Project Prompts

### Prompt: Weekly Progress Summary

**Use Case:** Summarize team progress and identify blockers

```
Create a weekly progress summary for Legend Open Quest.

Week of: [DATE_RANGE]

Teams/Areas to Report:
- Gameplay Programming
- Game Design
- Art and Animation
- Audio
- Infrastructure

For each area, provide:
1. Completed Work: What was finished
2. In Progress: Current tasks
3. Blockers: Issues preventing progress
4. Next Week: Planned work
5. Metrics: Lines of code, assets created, etc.

Summary:
- Overall progress toward milestones
- Major achievements
- Critical issues needing attention
- Resource allocation suggestions
```

### Prompt: Meeting Notes Template

**Use Case:** Document meeting outcomes and decisions

```
Create meeting notes for Legend Open Quest [MEETING_TYPE].

Meeting: [TITLE]
Date: [DATE]
Attendees: [NAMES]
Duration: [TIME]

Topics Discussed:
1. [TOPIC_1]
   - Discussion points
   - Decisions made
   - Action items

2. [TOPIC_2]
   - Discussion points
   - Decisions made
   - Action items

Action Items:
- [PERSON]: [TASK] - Due [DATE]

Next Meeting: [DATE_AND_TIME]
```

---

## Tips for Using These Prompts

1. **Customize Details**: Replace bracketed placeholders with specific project information
2. **Chain Prompts**: Use output from one prompt as input for another
3. **Iterate**: Refine results by asking follow-up questions or modifications
4. **Version Control**: Keep prompts and results in version control for reference
5. **Schedule Automation**: Set up regular prompts for recurring tasks (weekly updates, daily standup notes)
6. **Team Feedback**: Have team members suggest new prompts based on common needs

---

## Prompt Writing Best Practices

- **Be Specific**: Include relevant context and constraints
- **Define Output Format**: Specify how you want results structured
- **Add Examples**: When helpful, include example outputs
- **Set Tone**: Specify desired tone (formal, casual, creative, technical)
- **Include Constraints**: Mention length, style, or format requirements
- **Clarify Purpose**: Explain why you need the output
- **Request Formatting**: Ask for markdown, code blocks, tables, etc. as needed

