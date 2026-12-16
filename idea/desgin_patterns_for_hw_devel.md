# 🧩 Design Patterns for Hardware Development
### 🛠️ From HAL and IP Integration to FPGA, ASIC Low-Power, and RTOS Architecture
**⏱️ 30-minute presentation · 📅 2026**

> 🧭 Mermaid diagrams included for architecture, flows, and state transitions.

---

# 🗺️ Agenda & Timing

| ⏱️ Time | 🧭 Section |
|---|---|
| 0–5 min | 🎯 Why hardware patterns? Pattern map |
| 5–10 min | 🔌 HAL & driver-layer patterns |
| 10–14 min | 🧱 IP integration & verification patterns |
| 14–18 min | 🧠 Embedded control & resource optimization |
| 18–21 min | 🧩 FPGA interface design |
| 21–25 min | 🔋 ASIC low-power design |
| 25–28 min | 🧵 RTOS task architecture |
| 28–30 min | 🔑 Cross-scenario principles & Q&A |

---

# 🎯 Why Design Patterns for Hardware?

- 🧱 Hardware has **interfaces, timing, and resource constraints**
- 🔁 Reuse is hard when IP, drivers, and testbenches are tightly coupled
- 🧩 Patterns provide **encapsulation, adaptation, and decoupling**
- 📚 No single “Gang of Four” catalog, but mature pattern families exist:
  - 🔌 HAL / driver design
  - 🧱 IP integration
  - ✅ Verification
  - 🧠 Embedded control
  - 🏗️ ASIC resource optimization

💡 **Goal:** make variability manageable and reuse predictable.

---

# 🧭 Pattern Map

```mermaid
flowchart TD
  H["🔌 HAL / drivers"] --> H1["Wrapper + free()"]
  H --> H2["Re-export PAC"]
  H --> H3["ZST pins + split()"]

  I["🧱 IP integration"] --> I1["Wrapper"]
  I --> I2["Adapter"]
  I --> I3["Bridge"]
```

```mermaid
flowchart TD
  V["✅ Verification"] --> V1["Decorator"]
  V --> V2["Observer"]
  V --> V3["Factory"]

  E["🧠 Embedded control"] --> E1["Scheduled event queue"]
  E --> E2["Round-robin + safety"]
```

```mermaid
flowchart TD
  R["🏗️ Resource optimization"] --> R1["Flop arrays"]
  R --> R2["Shared memory"]
  R --> R3["Ping-pong buffers"]

  F["🧩 FPGA interfaces"] --> F1["GPIO / AXI4-Stream / AXI-Lite+IRQ"]
  A["🔋 ASIC low power"] --> A1["Clock gating / DVFS / shutoff"]
  T["🧵 RTOS"] --> T1["Blocking / priority / idle sleep"]
```

---

# 🔌 HAL Pattern 1: Wrapper + `free`

- 🧩 Wrap each non-`Copy` HAL peripheral in a new type
- 🧹 Provide `free()` that **consumes** the wrapper and returns the raw peripheral
- ✅ Prevents state residue and enables safe reset/recovery

```mermaid
stateDiagram-v2
  [*] --> RawPeripheral
  RawPeripheral --> Wrapped: wrap()
  Wrapped --> Active: configure/use
  Active --> Wrapped: idle
  Wrapped --> RawPeripheral: free()
  RawPeripheral --> [*]
```

**Pattern intent:**  
> “Take ownership, use safely, return cleanly.”

---

# 🔌 HAL Pattern 2: Re-export PAC + ZST Pins

- 📦 Re-export the register-access crate as `pac` at the HAL crate root
- 🔀 Let users switch between abstraction layers
- 📍 GPIO pins as **zero-sized types**: pin assignment becomes type information
- 🧩 `split()` returns a struct containing all pins
- 🔌 Implement `embedded-hal` traits on new wrapper types

```mermaid
flowchart LR
  PAC["📦 PAC register crate"] --> RE["HAL re-exports pac"]
  RE --> USER["👤 Application"]
  PIN["📍 GPIO pin ZST"] --> SPLIT["split()"]
  SPLIT --> PINS["Struct with all pins"]
  PINS --> TRAIT["embedded-hal traits"]
  TRAIT --> USER
```

**Result:** zero-cost abstraction + compile-time pin configuration.

---

# 🧱 IP Integration Patterns

| 🧩 Pattern | 🎯 Intent | 🏗️ Hardware example |
|---|---|---|
| 🧱 Wrapper | Adapt IP behavior to a new interface or system environment | Communication interface synthesis without editing IP |
| 🔁 Adapter | Convert one design interface to another | Unified abstract interface + protocol conversion |
| 🌉 Bridge | Decouple interface from implementation | Separate pixel acquisition from filters |

```mermaid
flowchart LR
  IP["IP core"] --> W["🧱 Wrapper"]
  W --> SYS["System interface"]

  U["Unified abstract interface"] --> AD["🔁 Adapter"]
  AD --> TARGET["Target component"]

  IF["Interface"] --> BR["🌉 Bridge"]
  BR --> IMPL["Implementation"]
```

💡 Use when soft IP is reused but interfaces do not match.

---

# ✅ Verification Patterns

- 🎨 **Decorator**
  - Dynamically add constraints or sequence combinations
  - Avoids subclass explosion
  - Used for constraint libraries and complex test scenarios
- 👀 **Observer**
  - Runtime configuration-register access triggers dependent updates
  - Keeps chip-level testbench configuration consistent
- 🏭 **Factory**
  - Creates verification components
  - Common in UVM/OVM environments

```mermaid
flowchart LR
  DEC["🎨 Decorator"] --> C["Constraint / sequence combination"]
  OBS["👀 Observer"] --> CFG["Runtime config sync"]
  FAC["🏭 Factory"] --> COMP["Verification component creation"]
```

💡 Software patterns are widely borrowed in UVM/OVM testbenches.

---

# 🧠 Embedded Control Patterns

- 📅 **Scheduled event queue**
  - Replaces fixed `switch-case` order
  - Supports dynamic add/delete/reorder
  - Can include execution start time for delayed scheduling
- 🔁 **Fixed round-robin + safety check**
  - Safety checks and interlocks run every main-loop iteration
  - Operational tasks distributed through the event queue
- 🛡️ **Encapsulated independence + redundancy**
  - Safety-critical routines as independent subroutines
  - Called from main loop and queued tasks → code-level redundancy

```mermaid
flowchart TD
  MAIN["🔁 Main loop"] --> SAFE["🛡️ Safety checks + interlocks"]
  SAFE --> QUEUE["📅 Scheduled event queue"]
  QUEUE --> T1["Task A"]
  QUEUE --> T2["Task B"]
  QUEUE --> T3["Delayed task"]
  T1 --> MAIN
  T2 --> MAIN
  T3 --> MAIN
```

---

# 🏗️ Resource Optimization Patterns

- 🧮 **Flop array instead of SRAM**
  - When memory demand is much smaller than the minimum SRAM macro
  - Example: 256 bits vs 1 kbit
  - Case study: **86% area reduction**
- 📏 **Shared memory + width reuse**
  - Use 64-bit macros when 32-bit read ports are unavailable
  - Reorganize storage so one access serves two cores
- 🔄 **Ping-pong buffer instead of dual-port memory**
  - Combine two single-port memories
  - Cost: extra routing and area overhead

```mermaid
flowchart TD
  D["Memory demand << min SRAM macro?"] -->|Yes| F["🧮 Flop array"]
  D -->|No| S["SRAM macro"]
  S --> P["Dual-port available?"]
  P -->|No| PP["🔄 Ping-pong single-port"]
  P -->|Yes| DP["Dual-port SRAM"]
```

---

# 🧩 FPGA Interface Design: Selection by Throughput & Latency

| 🔌 Interface | 📊 Behavior | 🎯 Best for |
|---|---|---|
| GPIO | ≤32-bit transfer **<1 µs** | Small packets, low latency, control |
| AXI4-Stream | 8196 B ≈ **4 µs**, ~**80 MB/s** | Continuous data streams, imaging, security |
| AXI-Lite + IRQ | Sub-µs register access, immediate IRQ | Hard real-time control |

```mermaid
flowchart TD
  START["Need FPGA interface?"] --> Q1{"Hard real-time?"}
  Q1 -->|Yes| A["AXI-Lite + IRQ"]
  Q1 -->|No| Q2{"Continuous data stream?"}
  Q2 -->|Yes| B["AXI4-Stream"]
  Q2 -->|No| C["GPIO"]
```

💡 **Rule:** choose by bottleneck — protocol, link, or response time.

---

# 🧩 FPGA Interconnect: ShareBus vs Crossbar vs Hybrid

- 🚌 **ShareBus**
  - Simple, but bandwidth-limited
  - Latency worsens as IP count grows
- 🕸️ **Crossbar**
  - Strong concurrency
  - Complexity and area grow with IP count
- 🧩 **Hybrid architecture**
  - High-speed IP → Crossbar submodule
  - Low-speed IP → ShareBus submodule
  - AXI bridge connects tiers

```mermaid
flowchart LR
  HS["High-speed IP<br/>DDR / image acquisition"] --> XB["🕸️ Crossbar"]
  XB --> BR["AXI bridge"]
  BR --> SB["🚌 ShareBus"]
  LS["Low-speed IP<br/>UART / IIC / SPI"] --> SB
```

📈 Case result: **+14.7% performance**, **+10.6% frequency-area ratio**

---

# 🔋 ASIC Low Power: Dynamic & Static

```mermaid
flowchart LR
  P["🔋 Power"] --> D["⚡ Dynamic"]
  P --> S["🧊 Static leakage"]
  D --> CG["⏱️ Clock gating"]
  D --> OI["🚧 Operand isolation"]
  D --> DVFS["📉 DVFS"]
  S --> PS["🔌 Power shutoff"]
  S --> MT["🎚️ Multi-Vt cells"]
```

- ⏱️ **Clock gating:** shut off register clock when idle
- 🚧 **Operand isolation:** block meaningless toggling
- 📉 **DVFS:** adjust voltage/frequency by load
- 🔌 **Power shutoff:** sleep transistors cut supply/ground
- 🎚️ **Multi-Vt:** high-Vt non-critical, low-Vt critical

---

# 🧪 ASIC Low-Power Case Study

- 🧱 Design: SDRAM controller on **SKY130** standard-cell library
- ⚙️ Method:
  - Plugin-based synthesis → automatic clock gating
  - RTL-level manual isolation cells → power gating
- 📊 Result:
  - **13.45% total power reduction**
  - **1.57 ns setup-time slack maintained**

```mermaid
sequenceDiagram
  participant RTL
  participant Synth as Synthesis
  participant Lib as SKY130 library
  RTL->>Synth: RTL + isolation cells
  Synth->>Synth: Auto clock gating
  Synth->>Lib: Map cells
  Lib-->>Synth: Timing / power
  Synth-->>RTL: 13.45% power reduction<br/>1.57 ns slack
```

💡 Open-source ASIC flows can implement low-power patterns effectively.

---

# 🧵 RTOS Task Architecture: State Model

```mermaid
stateDiagram-v2
  [*] --> Ready
  Ready --> Running: scheduler
  Running --> Ready: preempt / yield
  Running --> Blocked: wait semaphore/event
  Blocked --> Ready: event / ISR release
  Running --> Suspended: vTaskSuspend
  Suspended --> Ready: vTaskResume
```

- 🟢 **Ready**
- 🔵 **Running**
- 🟡 **Blocked**
- ⚪ **Suspended**

💡 The core question is not “how many tasks?”  
It is **how deterministic are state transitions and priority protection?**

---

# 🧵 RTOS Pattern: Event-Driven Blocking + Priority Protection

- 📡 Sensor task triggers → immediately blocks on a semaphore
- ⚡ ISR releases the semaphore
- 🚫 Avoids polling and CPU idle spin
- 🛡️ **Priority allocation for protection**
  - Responsive tasks: high priority
  - Heavy compute tasks: default **Suspended**
  - Activate only inside the decision window via `vTaskResume()`

```mermaid
sequenceDiagram
  participant Sensor as Sensor task
  participant Sem as Semaphore
  participant ISR as ISR
  participant Heavy as Heavy task
  Sensor->>Sem: take (block)
  ISR->>Sem: give
  Sem-->>Sensor: unblock
  Sensor->>Heavy: vTaskResume()
  Heavy->>Heavy: run in decision window
```

---

# 🧵 RTOS Pattern: Multi-Core Priority Levels

| 🎚️ Level | 🎯 Use |
|---|---|
| 5 | Service routines |
| 4 | Receive tasks |
| 3 | Completed application tasks |
| 2 | Next task to execute |
| 1 | Default application priority |
| 0 | Idle task |

```mermaid
flowchart LR
  L5["Level 5<br/>Service routines"] --> L4["Level 4<br/>Receive tasks"]
  L4 --> L3["Level 3<br/>Completed tasks"]
  L3 --> L2["Level 2<br/>Next task"]
  L2 --> L1["Level 1<br/>Default app"]
  L1 --> L0["Level 0<br/>Idle"]
```

💡 “Token-passing” dynamic priority adjustment avoids fixed-priority context-switch overhead.

---

# 🧵 RTOS Pattern: Idle Task as Power Hook

- 😴 FreeRTOS idle task has lowest priority
- 🪝 Idle hook can place the processor into sleep mode
- 🔋 When no task is ready, power consumption drops
- 🔁 Wake-up is event-driven

```mermaid
flowchart LR
  IDLE["😴 Idle task"] --> HOOK["🪝 Idle hook"]
  HOOK --> SLEEP["🔋 Processor sleep"]
  EVENT["⚡ Event / interrupt"] --> WAKE["🔁 Wake-up"]
  WAKE --> READY["🟢 Ready task"]
```

💡 Same principle as hardware gating: **stop work when there is no work.**

---

# 🔑 Cross-Scenario Principle

> **Replace implicit default behavior with explicit state/mode management.**

```mermaid
flowchart LR
  IMP["Implicit default behavior"] --> EXP["Explicit state / mode management"]
  EXP --> FPGA["🧩 FPGA: protocol tiers"]
  EXP --> ASIC["🔋 ASIC: gating / shutoff"]
  EXP --> RTOS["🧵 RTOS: blocking / suspension"]
  EXP --> IP["🧱 IP: adapter / bridge"]
  EXP --> VER["✅ Verification: decorator / observer"]
```

| 🧱 Scenario | 🧩 Pattern |
|---|---|
| FPGA interfaces | Protocol tiering instead of one bus |
| ASIC power | Gating/shutoff instead of continuous supply |
| RTOS tasks | Blocking/suspension instead of polling |
| IP integration | Adapter/bridge instead of glue-code sprawl |
| Verification | Decorator/observer instead of subclass explosion |

🎯 Let idle parts stop consuming resources; let active parts run predictably.

---

# 📌 Takeaways

- 🧩 Hardware patterns are **domain-specific but share a common goal**: manage variability
- 🔌 HAL patterns give safe ownership and zero-cost abstraction
- 🧱 IP/verification patterns reduce glue code and testbench coupling
- 🧩 FPGA: select interface by throughput/latency; use hybrid interconnect
- 🔋 ASIC: combine dynamic and static low-power techniques
- 🧵 RTOS: use event-driven blocking, priority protection, and idle sleep
- 🔑 **Explicit state > implicit behavior**

---

# ❓ Q&A

### 🙏 Thank you

**Questions?**
- 🧩 FPGA interface design
- 🔋 ASIC low-power design
- 🧵 RTOS task architecture
- 🔌 HAL / IP / verification patterns