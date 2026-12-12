import { Inject, Injectable, Logger } from '@nestjs/common';
import OpenAI from 'openai';
import { ENV, type Env } from '../../config/env';

/**
 * The one door to the language model. Every caller has a non-AI path: when no
 * key is configured (or the call fails) `available` is false / `ask` returns
 * null and the caller falls back to rules — the platform never stops working
 * because a model is down.
 */
@Injectable()
export class AiClient {
  private readonly log = new Logger('AI');
  private readonly client: OpenAI | null;

  constructor(@Inject(ENV) private readonly env: Env) {
    this.client = env.openaiKey ? new OpenAI({ apiKey: env.openaiKey }) : null;
  }

  get available(): boolean {
    return !!this.client;
  }

  async ask(system: string, user: string): Promise<string | null> {
    if (!this.client) return null;
    try {
      const res = await this.client.responses.create({
        model: this.env.aiModel,
        instructions: system,
        input: user,
        reasoning: { effort: 'low' },
      });
      return res.output_text ?? null;
    } catch (e) {
      this.log.warn(`model call failed: ${(e as Error).message}`);
      return null;
    }
  }

  /** Ask for JSON and parse it; null on any failure. */
  async askJson<T>(system: string, user: string): Promise<T | null> {
    const text = await this.ask(`${system}\nReply with one JSON object only, no prose, no code fence.`, user);
    if (!text) return null;
    try {
      return JSON.parse(text.replace(/^```(json)?|```$/g, '').trim()) as T;
    } catch {
      return null;
    }
  }
}
