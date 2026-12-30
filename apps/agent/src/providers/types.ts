export type JSONSchema = Record<string, unknown>;

export interface TextBlock {
  type: 'text';
  text: string;
}

export interface ToolUseBlock {
  type: 'tool_use';
  id: string;
  name: string;
  input: unknown;
}

export interface ToolResultBlock {
  type: 'tool_result';
  toolUseId: string;
  content: string;
  isError: boolean;
}

export type ContentBlock = TextBlock | ToolUseBlock | ToolResultBlock;

export interface Message {
  role: 'user' | 'assistant';
  content: ContentBlock[];
}

export interface ToolDef {
  name: string;
  description: string;
  inputSchema: JSONSchema;
}

export interface CompletionRequest {
  system: string;
  messages: Message[];
  tools: ToolDef[];
  maxTokens: number;
}

export type StopReason = 'tool_use' | 'end_turn' | 'max_tokens';

export interface Usage {
  tokensIn: number;
  tokensOut: number;
}

export interface CompletionResponse {
  content: Array<TextBlock | ToolUseBlock>;
  stopReason: StopReason;
  usage: Usage;
  model: string;
}

export interface ModelProvider {
  name: string;
  complete(req: CompletionRequest): Promise<CompletionResponse>;
}
