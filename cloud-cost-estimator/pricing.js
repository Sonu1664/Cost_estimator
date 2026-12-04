/*
 * Sample pricing data (USD) for AWS, Azure and Google Cloud.
 * These are APPROXIMATE, rounded on-demand list prices for a US-East style region,
 * meant for rough planning. Always confirm with each provider's official calculator.
 * Edit the numbers below to keep the tool up to date.
 */
const PRICING = {
  updated: "2026-10",
  providers: {
    aws: {
      name: "AWS",
      color: "#f59e0b",
      compute: {
        small:  { label: "2 vCPU / 4 GB (t3.medium)",     rate: 0.0416 },
        medium: { label: "2 vCPU / 8 GB (m5.large)",      rate: 0.096 },
        large:  { label: "4 vCPU / 16 GB (m5.xlarge)",    rate: 0.192 },
        xlarge: { label: "8 vCPU / 32 GB (m5.2xlarge)",   rate: 0.384 },
        xxlarge:{ label: "16 vCPU / 64 GB (m5.4xlarge)",  rate: 0.768 },
        memory: { label: "4 vCPU / 32 GB memory-optimized (r5.xlarge)", rate: 0.252 }
      },
      storage: { object: 0.023, block: 0.08, archive: 0.0036 },
      db: { small: 0.068, medium: 0.171, large: 0.342, storage: 0.115 },
      egress: { rate: 0.09, freeGb: 100 },
      serverless: { perMillionReq: 0.20, perGbSecond: 0.0000166667, freeReqM: 1, freeGbSeconds: 400000 }
    },
    azure: {
      name: "Azure",
      color: "#3b82f6",
      compute: {
        small:  { label: "2 vCPU / 4 GB (B2s)",           rate: 0.0416 },
        medium: { label: "2 vCPU / 8 GB (D2s v3)",        rate: 0.096 },
        large:  { label: "4 vCPU / 16 GB (D4s v3)",       rate: 0.192 },
        xlarge: { label: "8 vCPU / 32 GB (D8s v3)",       rate: 0.384 },
        xxlarge:{ label: "16 vCPU / 64 GB (D16s v3)",     rate: 0.768 },
        memory: { label: "4 vCPU / 32 GB memory-optimized (E4s v3)", rate: 0.252 }
      },
      storage: { object: 0.018, block: 0.075, archive: 0.002 },
      db: { small: 0.07, medium: 0.18, large: 0.36, storage: 0.115 },
      egress: { rate: 0.087, freeGb: 100 },
      serverless: { perMillionReq: 0.20, perGbSecond: 0.000016, freeReqM: 1, freeGbSeconds: 400000 }
    },
    gcp: {
      name: "Google Cloud",
      color: "#10b981",
      compute: {
        small:  { label: "2 vCPU / 4 GB (e2-medium)",     rate: 0.0335 },
        medium: { label: "2 vCPU / 8 GB (e2-standard-2)", rate: 0.067 },
        large:  { label: "4 vCPU / 16 GB (e2-standard-4)",rate: 0.134 },
        xlarge: { label: "8 vCPU / 32 GB (e2-standard-8)",rate: 0.268 },
        xxlarge:{ label: "16 vCPU / 64 GB (e2-standard-16)", rate: 0.536 },
        memory: { label: "4 vCPU / 32 GB memory-optimized (n2-highmem-4)", rate: 0.262 }
      },
      storage: { object: 0.020, block: 0.10, archive: 0.0012 },
      db: { small: 0.075, medium: 0.15, large: 0.30, storage: 0.17 },
      egress: { rate: 0.12, freeGb: 200 },
      serverless: { perMillionReq: 0.40, perGbSecond: 0.0000165, freeReqM: 2, freeGbSeconds: 400000 }
    }
  },
  regions: {
    "us-east":   { label: "US East (N. Virginia / Iowa)", mult: 1.00 },
    "us-west":   { label: "US West (Oregon / California)", mult: 1.03 },
    "eu-west":   { label: "Europe (Ireland / Belgium)", mult: 1.08 },
    "ap-south":  { label: "Asia Pacific (Mumbai)", mult: 1.10 },
    "ap-se":     { label: "Asia Pacific (Singapore)", mult: 1.15 },
    "ap-ne":     { label: "Asia Pacific (Tokyo)", mult: 1.22 },
    "ap-au":     { label: "Asia Pacific (Sydney)", mult: 1.20 },
    "sa-east":   { label: "South America (São Paulo)", mult: 1.50 }
  },
  commitments: {
    ondemand: { label: "On-demand (pay as you go)", mult: 1.00 },
    year1:    { label: "1-year commitment (~30% off)", mult: 0.70 },
    year3:    { label: "3-year commitment (~50% off)", mult: 0.50 },
    spot:     { label: "Spot / preemptible (~70% off, can be interrupted)", mult: 0.30 }
  },
  hoursPerMonth: 730
};

if (typeof module !== "undefined") module.exports = PRICING;
