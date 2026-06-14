import Anthropic from '@anthropic-ai/sdk';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import { z } from 'zod';
import type { ExtractionProvider, ProviderKind } from '../src/extraction';
import type { Utterance } from '../src/intake/types';
import type { StreamToken } from '../src/sources/types';
import { mapModelTokens, type ModelToken } from './mapModelTokens';

const PulseItem = z.object({
  kind: z.literal('pulse'),
  topic: z.string(),
  weight: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  sourceIndices: z.array(z.number()),
  quote: z.string(),
});

const FractureItem = z.object({
  kind: z.literal('fracture'),
  concept: z.string(),
  action: z.enum(['use', 'fracture']),
  fragments: z.array(z.string()).optional(),
  sourceIndices: z.array(z.number()),
  quote: z.string(),
});

const OutputSchema = z.object({
  tokens: z.array(z.discriminatedUnion('kind', [PulseItem, FractureItem])),
});

const SYSTEM = `You analyze meeting transcripts for two signals.

PULSE (topic allocation): when an utterance is substantively about a topic, emit
a pulse token. "topic" is a short Title Case noun phrase (e.g. "Roadmap",
"Hiring"). "weight" is 1-3 by how central the topic is to that utterance.

FRACTURE (concept divergence): when two or more speakers use the SAME term to
mean DIFFERENT things, emit a fracture. Emit action "use" on a concept's first
notable mention, and action "fracture" when a later speaker uses it divergently
("fragments" = the disagreeing speaker names, in order). Only flag genuine
divergence, not mere repetition.

For every token: "sourceIndices" are the [n] indices of the utterances it is
based on (a fracture cites at least the two divergent utterances), and "quote"
is a short verbatim snippet from the primary utterance. Do not invent indices or
quotes. Omit weak or speculative signals. Return an empty token list if nothing
clearly qualifies.`;

export class ClaudeProvider implements ExtractionProvider {
  private client: Anthropic;

  constructor(apiKey: string, private model: string) {
    this.client = new Anthropic({ apiKey });
  }

  async extract(chunk: Utterance[], kinds: ProviderKind[]): Promise<StreamToken[]> {
    const transcript = chunk.map(u => `[${u.index}] ${u.speaker}: ${u.text}`).join('\n');

    const response = await this.client.messages.parse({
      model: this.model,
      max_tokens: 8000,
      thinking: { type: 'adaptive' },
      output_config: { format: zodOutputFormat(OutputSchema) },
      system: SYSTEM,
      messages: [
        {
          role: 'user',
          content: `Extract ${kinds.join(' and ')} tokens from these utterances:\n\n${transcript}`,
        },
      ],
    });

    const items = (response.parsed_output?.tokens ?? []) as ModelToken[];
    return mapModelTokens(items, chunk);
  }
}
