# Legend Open Quest - Coding Style Guide

## Overview
This style guide establishes conventions for code written in the Legend Open Quest project. Consistency in style improves readability, maintainability, and collaboration across the team.

## Naming Conventions

### Variables and Functions
- Use `camelCase` for variables and function names
- Use descriptive names that clearly indicate purpose
- Avoid single-letter variable names except in loops (i, j, k)
- Examples: `playerHealth`, `calculateDamage()`, `isAlive`

### Constants
- Use `UPPER_SNAKE_CASE` for constants
- Group related constants together
- Examples: `MAX_PLAYER_LEVEL`, `DEFAULT_SPAWN_POINT`, `ATTACK_COOLDOWN`

### Classes and Interfaces
- Use `PascalCase` for class names
- Use `PascalCase` for interface names
- Examples: `PlayerCharacter`, `QuestManager`, `IInventoryItem`

### Files and Directories
- Use `kebab-case` for file names (lowercase with hyphens)
- Use descriptive names that reflect content
- Organize by feature/module
- Examples: `player-manager.ts`, `quest-system.ts`, `ui-components/`

## Code Formatting

### Indentation
- Use 2 spaces for indentation (not tabs)
- Maintain consistent indentation across nested blocks

### Line Length
- Keep lines under 100 characters when possible
- Break long lines logically at appropriate points
- Prioritize readability over strict adherence

### Spacing
- Use single spaces around operators: `x = 5`, `if (x > 10)`
- Use spaces after keywords: `if (condition)`, `function myFunc()`
- No space before opening parenthesis in function calls: `myFunc(arg)`
- Space after comma in parameter lists: `function(arg1, arg2, arg3)`

### Braces
- Use opening brace on the same line: `if (condition) {`
- Always use braces for blocks, even single-line statements
- Close brace on its own line (unless part of else/else if)

## Comments and Documentation

### Inline Comments
- Use `//` for brief explanatory comments
- Place on the line above the code or at end of line
- Keep comments up-to-date with code changes
- Avoid obvious comments that repeat what the code does

### Function Documentation
- Document public functions with JSDoc-style comments
- Include description, parameters, return value, and examples
```
/**
 * Calculates damage dealt by an attack
 * @param {number} attackPower - Base attack power stat
 * @param {number} defenseRating - Target's defense value
 * @returns {number} Actual damage dealt after calculations
 */
function calculateDamage(attackPower, defenseRating) {
  // implementation
}
```

### Block Comments
- Use `/* */` for multi-line explanations
- Useful for explaining complex algorithms or design decisions

## Best Practices

### DRY Principle
- Don't Repeat Yourself - extract repeated code into functions
- Create utility functions for common operations
- Use inheritance and composition appropriately

### Error Handling
- Always handle errors explicitly
- Provide meaningful error messages
- Log errors appropriately for debugging
- Don't silently fail

### Performance
- Avoid unnecessary loops and nested iterations
- Cache computed values when appropriate
- Profile code before over-optimizing
- Document performance-critical sections

### Testing
- Write tests alongside new features
- Aim for at least 80% code coverage
- Test edge cases and error conditions
- Keep tests focused and readable

## Imports and Dependencies

### Import Organization
- Group imports by category: standard library, dependencies, local modules
- Sort alphabetically within each group
- Use absolute imports from configured root paths
- Avoid circular dependencies

### Unused Code
- Remove unused imports and variables
- Use linting tools to identify dead code
- Document why temporarily disabled code exists

## Version Control

### Commit Messages
- Write clear, descriptive commit messages
- Use present tense: "Add feature" not "Added feature"
- Reference issue numbers when applicable
- Keep commits focused on single features/fixes

### Branching
- Use `feature/`, `bugfix/`, `docs/` prefixes
- Keep branch names lowercase and kebab-case
- Delete merged branches promptly

## Tools and Linting

- Use ESLint for JavaScript/TypeScript validation
- Configure IDE to auto-format on save
- Run linter before committing code
- Address all linter warnings, not just errors

## Review Process

- All code changes require peer review
- Maintain this style guide during reviews
- Use constructive feedback for style violations
- Update guide when patterns change or improve
