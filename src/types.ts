export const agents = ["claude-code", "copilot-cli"] as const
export type Agent = typeof agents[number]
export const framework = "0.2.0"
export const day = 86_400_000

export type Kind = "request" | "message" | "plan" | "edit" | "read" | "check" | "review" | "commit" | "tool" | "compaction"
export type Usage = Partial<Record<"input" | "output" | "cacheRead" | "cacheWrite", number>>

// Only normalized markers and opaque operation keys enter the rules engine.
export interface Event {
  at: number
  line: number
  kind: Kind
  operation?: string
  file?: string
  ok?: boolean
  resultLine?: number
  criteria?: boolean
  steering?: boolean
}
export interface Session {
  id: string
  agent: Agent
  events: Event[]
  partial: boolean
  missingResults?: number
  unknownResults?: number
  usage: Usage
}
export interface Artifacts {
  instructions: string[]
  skills: boolean
  ci: boolean
  testSetup: boolean
  gitHistory: boolean
}
export interface Coverage {
  matched: number
  partial: number
  unreadable: number
  unrecognized: number
  duplicates: number
  stores: Agent[]
}
export interface Evidence {
  session: string
  agent: Agent
  at: string
  kind: Kind
  line: number
  resultLine?: number
}
