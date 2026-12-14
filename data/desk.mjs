export const labels = {
  returnPolicy: "Returns",
  shippingInformation: "Dispatch",
  warrantyInformation: "Warranty",
  availabilityStatus: "Availability",
  minimumOrderQuantity: "Minimum order"
};

export function classify(model, question) {
  const scores = [...model.bias];
  const words = new Set(question.toLowerCase().match(/[a-z]+/g));
  for (const word of words) {
    if (!Object.hasOwn(model.words, word)) continue;
    model.words[word].forEach((value, i) => scores[i] += value);
  }
  const ranking = scores.map((value, i) => ({field: model.labels[i], value}))
    .sort((a, b) => b.value - a.value);
  const [first, second] = ranking;
  // A product record cannot answer questions about an individual order.
  if (/\b(track\w*|arriv\w*|delivery|fees?|costs?|paid|pending|status of my|refund status|my order|cancel\w*|address|price|exchange\w*|where|why|damaged|free|and|or)\b/i.test(question)
      || /\b(transfer\w*|ship(?:ping|s)? to|international\w*|countries|destination)\b/i.test(question)
      || first.value - second.value < 1.25) return "review";
  return first.field;
}

export function inspect(model, question, product) {
  const field = classify(model, question);
  const value = product[field];
  if (!Object.hasOwn(labels, field) || (field === "minimumOrderQuantity"
      ? !Number.isInteger(value) || value < 1
      : typeof value !== "string" || !value.trim())) {
    return {field: "review", answer: "Check with support. Try one question about dispatch, returns, warranty, availability or minimum order."};
  }
  return {field, answer: field === "minimumOrderQuantity" ? value + " units" : value};
}

export async function lookup(model, id, question, request = fetch) {
  if (!Number.isSafeInteger(id) || id < 1) throw Error("Enter a positive product ID.");
  const url = "https://dummyjson.com/products/" + id;
  const start = performance.now();
  const response = await request(url, {signal: AbortSignal.timeout(8000), cache: "no-store"});
  if (!response.ok) throw Error(response.status === 404 ? "Product not found." : "Catalog unavailable. Please retry.");
  const data = await response.json();
  if (data.id !== id || typeof data.title !== "string") throw Error("Unexpected product record.");
  const product = {id, title: data.title};
  for (const key of Object.keys(labels)) product[key] = data[key];
  return {question, product, url, at: new Date().toISOString(),
    elapsedMs: Math.round(performance.now() - start), ...inspect(model, question, product)};
}
