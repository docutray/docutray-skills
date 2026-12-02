## ADDED Requirements

### Requirement: Split coverage
The skill SHALL explain how to split a file that holds several documents into typed segments and how to extract each segment, through the CLI (`docutray split`, `--extract`, `--output-dir`, `split status`), the MCP tools (`split_document`, `get_split_status`), and the Node and Python SDKs, with the details in `references/platform/split.md`.

#### Scenario: Agent receives a multi-document file
- **WHEN** an agent must extract data from a file that holds several documents
- **THEN** the skill SHALL direct it to split the file first, skip `otro` segments, and convert each segment's crop with the segment's document type

#### Scenario: Candidate list
- **WHEN** an agent builds the candidate list for a split
- **THEN** the skill SHALL state that it takes 1 to 20 codes and must not include `otro`

#### Scenario: MCP without cropping
- **WHEN** only the MCP tools are available
- **THEN** the skill SHALL state that they return segments but do not crop, and how to crop outside MCP
