import fetch from 'node:fs';

const BASE_URL = 'http://127.0.0.1:8000';

const results = [];

function record(name, pass, details) {
  results.push({ name, pass, details });
  console.log(`${pass ? '✅ PASS' : '❌ FAIL'}: ${name}`);
  if (details) console.log(`   ${details}`);
}

async function runTests() {
  console.log('=== STARTING AUTOMATED FLOW AND CONTRACT TESTS ===\n');

  // 1. Health check
  try {
    const res = await globalThis.fetch(`${BASE_URL}/health`);
    const data = await res.json();
    const pass = data.status === 'ok' && data.model === 'openai/gpt-oss-20b' && data.plan_storage === 'Sqlite' && data.redis === false;
    record('1. Backend Online Check', pass, `status=${data.status}, model=${data.model}, storage=${data.plan_storage}, redis=${data.redis}`);
  } catch (err) {
    record('1. Backend Online Check', false, err.message);
  }

  // 2. Chip 1: Pune -> Goa
  let puneGoaPlan = null;
  try {
    const res = await globalThis.fetch(`${BASE_URL}/plan`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: 'full_trip', query: 'pune se goa 5 din 2 log 60k budget, beaches' }),
    });
    puneGoaPlan = await res.json();
    const pass = puneGoaPlan && !puneGoaPlan.needs_clarification &&
      puneGoaPlan.trip && puneGoaPlan.trip.destination?.toLowerCase().includes('goa') &&
      puneGoaPlan.transport && puneGoaPlan.transport.options.length > 0 &&
      puneGoaPlan.hotels && puneGoaPlan.chosen_hotel &&
      puneGoaPlan.weather && puneGoaPlan.weather.forecast.length > 0 &&
      puneGoaPlan.activities && puneGoaPlan.activities.places.length > 0 &&
      puneGoaPlan.budget && puneGoaPlan.budget.total > 0 &&
      puneGoaPlan.itinerary && puneGoaPlan.itinerary.length > 0;
    record('2a. Sample Chip 1 (Pune -> Goa Full Trip)', pass, `thread_id=${puneGoaPlan.thread_id}, days=${puneGoaPlan.trip?.days}, total_budget=₹${puneGoaPlan.budget?.total}`);
  } catch (err) {
    record('2a. Sample Chip 1 (Pune -> Goa Full Trip)', false, err.message);
  }

  // 2b. Chip 2: Delhi -> Jaipur
  try {
    const res = await globalThis.fetch(`${BASE_URL}/plan`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: 'full_trip', query: 'delhi to jaipur 3 days 2 people 25k' }),
    });
    const plan = await res.json();
    const pass = plan && !plan.needs_clarification && plan.trip?.destination?.toLowerCase().includes('jaipur') &&
      plan.transport?.options.length > 0 && plan.hotels && plan.itinerary?.length > 0;
    record('2b. Sample Chip 2 (Delhi -> Jaipur Full Trip)', pass, `destination=${plan.trip?.destination}, days=${plan.trip?.days}`);
  } catch (err) {
    record('2b. Sample Chip 2 (Delhi -> Jaipur Full Trip)', false, err.message);
  }

  // 2c. Chip 3: Mumbai -> Manali
  try {
    const res = await globalThis.fetch(`${BASE_URL}/plan`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: 'full_trip', query: 'mumbai to manali 6 days luxury style' }),
    });
    const plan = await res.json();
    const pass = plan && !plan.needs_clarification && plan.trip?.destination?.toLowerCase().includes('manali') &&
      plan.transport?.options.length > 0 && plan.hotels && plan.itinerary?.length > 0;
    record('2c. Sample Chip 3 (Mumbai -> Manali Full Trip)', pass, `destination=${plan.trip?.destination}, days=${plan.trip?.days}`);
  } catch (err) {
    record('2c. Sample Chip 3 (Mumbai -> Manali Full Trip)', false, err.message);
  }

  // 3. Six Modes Filtering Verification
  const modes = [
    { mode: 'transport', query: 'mumbai to goa' },
    { mode: 'hotels', query: 'goa hotels' },
    { mode: 'weather', query: 'goa weather' },
    { mode: 'activities', query: 'jaipur sights' },
    { mode: 'budget', query: 'pune to goa 3 days 20k' },
  ];

  for (const m of modes) {
    try {
      const res = await globalThis.fetch(`${BASE_URL}/plan`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(m),
      });
      const data = await res.json();
      let pass = false;
      let note = '';
      if (m.mode === 'transport') {
        pass = !!data.transport && data.hotels === null && data.weather === null && data.activities === null && data.itinerary === null;
        note = `transport present, other 4 sections null`;
      } else if (m.mode === 'hotels') {
        pass = !!data.hotels && data.transport === null && data.weather === null && data.activities === null && data.itinerary === null;
        note = `hotels present, other 4 sections null`;
      } else if (m.mode === 'weather') {
        pass = !!data.weather && data.transport === null && data.hotels === null && data.activities === null && data.itinerary === null;
        note = `weather present, other 4 sections null`;
      } else if (m.mode === 'activities') {
        pass = !!data.activities && data.transport === null && data.hotels === null && data.weather === null && data.itinerary === null;
        note = `activities present, other 4 sections null`;
      } else if (m.mode === 'budget') {
        pass = !!data.budget && data.itinerary === null;
        note = `budget present, itinerary null`;
      }
      record(`3. Mode '${m.mode}' section isolation`, pass, note);
    } catch (err) {
      record(`3. Mode '${m.mode}' section isolation`, false, err.message);
    }
  }

  // 4. Clarification Flow: "goa trip" -> clarification -> answer -> completion
  try {
    const res1 = await globalThis.fetch(`${BASE_URL}/plan`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: 'full_trip', query: 'goa trip' }),
    });
    const clarifyData = await res1.json();
    const askedClarify = clarifyData.needs_clarification === true && typeof clarifyData.question === 'string';

    // Submit answer
    const res2 = await globalThis.fetch(`${BASE_URL}/plan`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: 'full_trip', query: 'goa trip. Starting from Pune for 4 days' }),
    });
    const planAfter = await res2.json();
    const completed = planAfter.needs_clarification === false && planAfter.trip?.destination === 'Goa' && planAfter.trip?.days === 4 && planAfter.itinerary?.length > 0;
    record('4. Clarification Flow (goa trip -> question -> answer -> complete plan)', askedClarify && completed, `Question: "${clarifyData.question}", Resolved Plan Days: ${planAfter.trip?.days}`);
  } catch (err) {
    record('4. Clarification Flow', false, err.message);
  }

  // 5. Replan Flow: update transport
  if (puneGoaPlan?.thread_id) {
    try {
      const res = await globalThis.fetch(`${BASE_URL}/replan`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          thread_id: puneGoaPlan.thread_id,
          selected_transport: 'Flight',
        }),
      });
      const replanned = await res.json();
      const pass = replanned.selected_transport === 'Flight' &&
        replanned.budget?.transport_option === 'Flight' &&
        replanned.thread_id === puneGoaPlan.thread_id;
      record('5. Transport Selection & Replan (POST /replan)', pass, `selected_transport=${replanned.selected_transport}, budget_transport=₹${replanned.budget?.transport}`);
    } catch (err) {
      record('5. Transport Selection & Replan (POST /replan)', false, err.message);
    }
  } else {
    record('5. Transport Selection & Replan (POST /replan)', false, 'No thread_id from chip 1');
  }

  // 6. Over-budget Query
  try {
    const res = await globalThis.fetch(`${BASE_URL}/plan`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mode: 'full_trip',
        query: 'mumbai to manali 6 days luxury 10k',
      }),
    });
    const plan = await res.json();
    const pass = plan.budget?.over_budget === true &&
      typeof plan.budget?.difference === 'number' && plan.budget.difference < 0 &&
      Array.isArray(plan.budget?.tips) && plan.budget.tips.length > 0;
    record('6. Over-Budget Detection & Saving Tips', pass, `over_budget=${plan.budget?.over_budget}, diff=₹${plan.budget?.difference}, tips_count=${plan.budget?.tips?.length}`);
  } catch (err) {
    record('6. Over-Budget Detection & Saving Tips', false, err.message);
  }

  // 7. Stats & Monitoring
  try {
    const res = await globalThis.fetch(`${BASE_URL}/stats`);
    const stats = await res.json();
    const pass = typeof stats.uptime_seconds === 'number' &&
      typeof stats.requests === 'number' && stats.requests > 0 &&
      typeof stats.agents === 'object' && Object.keys(stats.agents).length > 0 &&
      typeof stats.endpoints === 'object' && Object.keys(stats.endpoints).length > 0 &&
      stats.cache && stats.cache.hit_ratio === null; // Redis off
    record('7. Monitoring Telemetry & Redis-Disabled State', pass, `requests=${stats.requests}, agents_tracked=${Object.keys(stats.agents).length}, redis_cache_ratio=${stats.cache?.hit_ratio}`);
  } catch (err) {
    record('7. Monitoring Telemetry & Redis-Disabled State', false, err.message);
  }

  console.log('\n=== TEST RESULTS SUMMARY ===');
  const allPassed = results.every(r => r.pass);
  console.log(`Overall: ${results.filter(r => r.pass).length}/${results.length} tests PASSED.`);
  process.exit(allPassed ? 0 : 1);
}

runTests();
