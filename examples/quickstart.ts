/**
 * A runnable tour of the Qeet AI Node SDK: register an agent, give it a memory
 * (an entity + a fact), read the fact back, and list the module inventory.
 *
 * Run it against a local Qeet AI dev server:
 *
 *   QEETAI_API_KEY=sk_dev_... npx tsx examples/quickstart.ts
 */
import { QeetAIClient } from "@qeet-ai/node";

async function main(): Promise<void> {
  const client = new QeetAIClient({
    apiKey: process.env.QEETAI_API_KEY ?? "",
    baseUrl: process.env.QEETAI_BASE_URL, // undefined → http://localhost:4401
  });

  const agent = await client.identity.createAgent({
    name: "billing-copilot",
    metadata: { team: "finance" },
  });
  console.log("agent:", agent.id, agent.status);

  const entity = await client.memory.createEntity({ type: "customer", name: "Acme Corp" });

  await client.memory.writeFact({
    entity_id: entity.id,
    predicate: "plan",
    value: "enterprise",
    source: "crm-sync",
  });

  const facts = await client.memory.listFacts(entity.id);
  console.log(`${entity.name} has ${facts.facts.length} fact(s)`);

  const mods = await client.modules();
  console.log("modules available:", mods.modules.length);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
