export const FACEMEX_GLOBAL_AI_RESPONSE_POLICY: string;

export function requiresCurrentAIInformation(prompt?: string): boolean;
export function buildGlobalAIResponseInstruction(prompt?: string): string;
export function applyGlobalAIResponsePolicy<T>(payload: T): T;
export function prepareAIRequestBody(path: string, body: BodyInit | null | undefined): BodyInit | null | undefined;
