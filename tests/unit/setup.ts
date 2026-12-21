// Run every unit test in a timezone far from UTC with DST, so code that
// accidentally parses local wall-clock strings in the runner's zone fails.
process.env.TZ = "America/Los_Angeles";
