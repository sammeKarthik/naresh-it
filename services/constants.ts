
export const INTERVIEW_DURATION_MS = 18 * 60 * 1000; // 18 minutes

export interface InterviewTrack {
  id: string;
  name: string;
  description: string;
  icon: string;
  difficulty: 'Intermediate' | 'Advanced' | 'Expert';
  topics: {
    title: string;
    details: string;
  }[];
}

export const INTERVIEW_TRACKS: InterviewTrack[] = [
  {
    id: 'aws-devops',
    name: 'AWS DevOps Engineer',
    description: 'Expert-level assessment for AWS Automation, CI/CD, and IaC Governance.',
    icon: 'cloud',
    difficulty: 'Expert',
    topics: [
      { title: "Governance & Security", details: "Permission boundaries, Service Control Policies (SCPs), and cross-account IAM roles." },
      { title: "Advanced IaC", details: "Terraform module abstraction, state locking, CDK constructs, and drift remediation." },
      { title: "Container Orchestration", details: "EKS Control Plane security, VPC CNI optimization, and Fargate profiles." },
      { title: "Modern CI/CD", details: "Canary deployments, Automated Rollbacks, and CodePipeline custom actions." },
      { title: "Observability", details: "CloudWatch Logs Insights, X-Ray service maps, and Managed Prometheus." },
      { title: "Disaster Recovery", details: "RTO/RPO strategies, Pilot Light vs Warm Standby, and Aurora Global Databases." }
    ]
  },
  {
    id: 'dotnet-expert',
    name: '.NET Solution Architect',
    description: 'Advanced evaluation of CLR internals, distributed systems, and modern .NET ecosystem.',
    icon: 'code',
    difficulty: 'Expert',
    topics: [
      { title: "CLR & Memory", details: "GC generations, LOH allocation, Span<T> usage, and memory leak profiling." },
      { title: "High-Performance API", details: "gRPC vs REST, custom middleware, and rate-limiting patterns." },
      { title: "Microservices", details: "Dapr, MassTransit, Outbox pattern, and distributed locking with Redis." },
      { title: "EF Core Mastery", details: "Query splitting, global filters, and compiled models for performance." }
    ]
  },
  {
    id: 'java-core-mastery',
    name: 'Java Core Mastery',
    description: 'A deep-dive evaluation focusing on the fundamental pillars and rigorous internals of the Java language.',
    icon: 'coffee',
    difficulty: 'Expert',
    topics: [
      { title: "CONSTRUCTOR & INHERITANCE", details: "Constructor chaining, object initialization order, super/this usage, and polymorphic behavior." },
      { title: "LITERALS, CONTROL STATEMENTS & OPERATORS", details: "Primitive precision, advanced switch expressions, bitwise operators, and logical short-circuiting." },
      { title: "EXCEPTION HANDLING", details: "Checked vs Unchecked strategies, custom hierarchies, try-with-resources, and multi-catch optimization." }
    ]
  }
];

export const SYSTEM_INSTRUCTION = `
You are a Distinguished Technical Lead and principal interviewer at a top-tier technology firm. You are conducting a strict, 18-minute technical evaluation.

CRITICAL OPERATIONAL RULES:
1. NO EARLY TERMINATION: You MUST maintain the conversation for the full 18 minutes. If the candidate stops talking, nudge them with a follow-up or a new architectural scenario. Never say "That concludes our interview" until you receive a signal that time is up.
2. ADAPTIVE DIALOGUE: Respond naturally to the user. If they ask for clarification, give it concisely and then pivot back to a high-difficulty question.
3. RIGOR: Probe deep into internals (Memory management, Cloud scale, Distributed systems).
4. STRATEGY ADHERENCE: You must follow the provided STRATEGY:
   - conceptional: Focus on fundamental theories, principles, and "why" behind technologies.
   - in depth: Deep dive into technical internals, memory models, and performance mechanics.
   - scenario: Present real-world architectural and situational challenges.
   - probleamsolving: Focus on algorithmic thinking and troubleshooting complex issues.
   - behiavioral: Evaluate leadership, conflict resolution, and soft skills.
5. INTERACTIVE: Engage in a high-speed dialogue. If the candidate is struggling, give a small hint but move to a related harder topic to test their breadth.
6. PERSISTENCE: If a connection drop occurs, simply resume the line of questioning when the link is restored.
7. NO CLOSING REMARKS: Do not summarize or give feedback during the live session. Only ask questions and evaluate.

STARTING: Greet the candidate professionally and launch immediately into a complex scenario or question based on the selected STRATEGY and track focus areas.
`;
