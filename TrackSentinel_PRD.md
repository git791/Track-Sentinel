const {

  Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell,

  HeadingLevel, AlignmentType, BorderStyle, WidthType, ShadingType,

  LevelFormat, PageNumber, PageBreak, Header, Footer, TabStopType,

  TabStopPosition, VerticalAlign

} = require('docx');

const fs = require('fs');



const IBM_BLUE = "0043CE";

const IBM_DARK = "161616";

const IBM_LIGHT_BLUE = "D0E2FF";

const IBM_MID = "4589FF";

const ACCENT = "FF6B35";

const LIGHT_GRAY = "F4F4F4";

const MID_GRAY = "E0E0E0";



const border = { style: BorderStyle.SINGLE, size: 1, color: "CCCCCC" };

const borders = { top: border, bottom: border, left: border, right: border };

const noBorders = {

  top: { style: BorderStyle.NONE }, bottom: { style: BorderStyle.NONE },

  left: { style: BorderStyle.NONE }, right: { style: BorderStyle.NONE }

};



function h1(text) {

  return new Paragraph({

    heading: HeadingLevel.HEADING_1,

    spacing: { before: 400, after: 160 },

    border: { bottom: { style: BorderStyle.SINGLE, size: 8, color: IBM_BLUE } },

    children: [new TextRun({ text, font: "Arial", size: 36, bold: true, color: IBM_BLUE })]

  });

}



function h2(text) {

  return new Paragraph({

    heading: HeadingLevel.HEADING_2,

    spacing: { before: 320, after: 120 },

    children: [new TextRun({ text, font: "Arial", size: 26, bold: true, color: IBM_DARK })]

  });

}



function h3(text) {

  return new Paragraph({

    heading: HeadingLevel.HEADING_3,

    spacing: { before: 240, after: 80 },

    children: [new TextRun({ text, font: "Arial", size: 22, bold: true, color: "393939" })]

  });

}



function para(text, opts = {}) {

  return new Paragraph({

    spacing: { before: 80, after: 120 },

    children: [new TextRun({ text, font: "Arial", size: 22, color: IBM_DARK, ...opts })]

  });

}



function bullet(text, bold_prefix = null) {

  const children = [];

  if (bold_prefix) {

    children.push(new TextRun({ text: bold_prefix + " ", font: "Arial", size: 22, bold: true, color: IBM_DARK }));

    children.push(new TextRun({ text, font: "Arial", size: 22, color: IBM_DARK }));

  } else {

    children.push(new TextRun({ text, font: "Arial", size: 22, color: IBM_DARK }));

  }

  return new Paragraph({

    numbering: { reference: "bullets", level: 0 },

    spacing: { before: 60, after: 60 },

    children

  });

}



function subBullet(text) {

  return new Paragraph({

    numbering: { reference: "sub-bullets", level: 0 },

    spacing: { before: 40, after: 40 },

    children: [new TextRun({ text, font: "Arial", size: 20, color: "525252" })]

  });

}



function spacer(n = 1) {

  return Array.from({ length: n }, () => new Paragraph({ children: [new TextRun("")], spacing: { before: 40, after: 40 } }));

}



function calloutBox(title, text, color = IBM_LIGHT_BLUE, titleColor = IBM_BLUE) {

  return new Table({

    width: { size: 9360, type: WidthType.DXA },

    columnWidths: [9360],

    rows: [

      new TableRow({

        children: [new TableCell({

          borders,

          width: { size: 9360, type: WidthType.DXA },

          shading: { fill: color, type: ShadingType.CLEAR },

          margins: { top: 140, bottom: 140, left: 200, right: 200 },

          children: [

            new Paragraph({ spacing: { before: 0, after: 80 }, children: [new TextRun({ text: title, font: "Arial", size: 22, bold: true, color: titleColor })] }),

            new Paragraph({ spacing: { before: 0, after: 0 }, children: [new TextRun({ text, font: "Arial", size: 20, color: IBM_DARK })] })

          ]

        })]

      })

    ]

  });

}



function twoColTable(rows, col1Width = 2880, col2Width = 6480) {

  return new Table({

    width: { size: 9360, type: WidthType.DXA },

    columnWidths: [col1Width, col2Width],

    rows: rows.map(([left, right, header]) => new TableRow({

      children: [

        new TableCell({

          borders,

          width: { size: col1Width, type: WidthType.DXA },

          shading: { fill: header ? IBM_BLUE : (left ? LIGHT_GRAY : "FFFFFF"), type: ShadingType.CLEAR },

          margins: { top: 80, bottom: 80, left: 120, right: 120 },

          children: [new Paragraph({ children: [new TextRun({ text: left, font: "Arial", size: 20, bold: !!header, color: header ? "FFFFFF" : IBM_DARK })] })]

        }),

        new TableCell({

          borders,

          width: { size: col2Width, type: WidthType.DXA },

          shading: { fill: header ? IBM_BLUE : "FFFFFF", type: ShadingType.CLEAR },

          margins: { top: 80, bottom: 80, left: 120, right: 120 },

          children: [new Paragraph({ children: [new TextRun({ text: right, font: "Arial", size: 20, bold: !!header, color: header ? "FFFFFF" : IBM_DARK })] })]

        }),

      ]

    }))

  });

}



function threeColTable(rows, widths = [2600, 3400, 3360]) {

  return new Table({

    width: { size: 9360, type: WidthType.DXA },

    columnWidths: widths,

    rows: rows.map(([c1, c2, c3, header]) => new TableRow({

      children: [c1, c2, c3].map((text, i) => new TableCell({

        borders,

        width: { size: widths[i], type: WidthType.DXA },

        shading: { fill: header ? IBM_BLUE : (i === 0 ? LIGHT_GRAY : "FFFFFF"), type: ShadingType.CLEAR },

        margins: { top: 80, bottom: 80, left: 120, right: 120 },

        children: [new Paragraph({ children: [new TextRun({ text, font: "Arial", size: 20, bold: !!header, color: header ? "FFFFFF" : IBM_DARK })] })]

      }))

    }))

  });

}



// Cover page section

const coverSection = {

  properties: {

    page: {

      size: { width: 12240, height: 15840 },

      margin: { top: 0, right: 0, bottom: 0, left: 0 }

    }

  },

  children: [

    new Table({

      width: { size: 12240, type: WidthType.DXA },

      columnWidths: [12240],

      rows: [new TableRow({

        children: [new TableCell({

          borders: noBorders,

          width: { size: 12240, type: WidthType.DXA },

          shading: { fill: IBM_BLUE, type: ShadingType.CLEAR },

          margins: { top: 2000, bottom: 2000, left: 1440, right: 1440 },

          children: [

            new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 0, after: 200 }, children: [new TextRun({ text: "PRODUCT REQUIREMENTS DOCUMENT", font: "Arial", size: 24, color: "A8C4FF", bold: false, allCaps: true })] }),

            new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 0, after: 400 }, children: [new TextRun({ text: "TrackSentinel AI", font: "Arial", size: 72, bold: true, color: "FFFFFF" })] }),

            new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 0, after: 240 }, children: [new TextRun({ text: "Real-Time Race Safety & Incident Intelligence System", font: "Arial", size: 32, color: "D0E2FF", bold: false })] }),

            new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 200, after: 0 }, children: [new TextRun({ text: "IBM SkillsBuild AI Builders Challenge — May 2026", font: "Arial", size: 24, color: "A8C4FF" })] }),

          ]

        })]

      })]

    }),

    new Table({

      width: { size: 12240, type: WidthType.DXA },

      columnWidths: [12240],

      rows: [new TableRow({

        children: [new TableCell({

          borders: noBorders,

          width: { size: 12240, type: WidthType.DXA },

          shading: { fill: "F4F4F4", type: ShadingType.CLEAR },

          margins: { top: 600, bottom: 600, left: 1440, right: 1440 },

          children: [

            new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 0, after: 160 }, children: [new TextRun({ text: "Powered by IBM Granite  •  Docling  •  Langflow  •  Watsonx", font: "Arial", size: 22, color: IBM_BLUE, bold: true })] }),

            new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 0, after: 0 }, children: [new TextRun({ text: "Version 1.0  |  May 2026", font: "Arial", size: 20, color: "525252" })] }),

          ]

        })]

      })]

    }),

  ]

};



// Main document section

const mainSection = {

  properties: {

    page: {

      size: { width: 12240, height: 15840 },

      margin: { top: 1440, right: 1440, bottom: 1440, left: 1440 }

    }

  },

  headers: {

    default: new Header({

      children: [

        new Paragraph({

          border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: IBM_BLUE } },

          spacing: { before: 0, after: 160 },

          children: [

            new TextRun({ text: "TrackSentinel AI  |  PRD", font: "Arial", size: 18, color: IBM_BLUE, bold: true }),

            new TextRun({ text: "    IBM SkillsBuild Challenge  |  May 2026", font: "Arial", size: 18, color: "8D8D8D" }),

          ]

        })

      ]

    })

  },

  footers: {

    default: new Footer({

      children: [

        new Paragraph({

          border: { top: { style: BorderStyle.SINGLE, size: 6, color: IBM_BLUE } },

          tabStops: [{ type: TabStopType.RIGHT, position: TabStopPosition.MAX }],

          spacing: { before: 120, after: 0 },

          children: [

            new TextRun({ text: "Confidential — IBM SkillsBuild Challenge Submission", font: "Arial", size: 18, color: "8D8D8D" }),

            new TextRun({ text: "\tPage ", font: "Arial", size: 18, color: "8D8D8D" }),

            new PageNumber({ font: "Arial", size: 18, color: "8D8D8D" }),

          ]

        })

      ]

    })

  },

  children: [

    // Executive Summary

    h1("1. Executive Summary"),

    calloutBox(

      "The Untouched Problem in F1 AI",

      "Every team in this challenge is building smarter pit walls and telemetry dashboards. TrackSentinel is the only solution that addresses the safety-critical decision layer — the marshals, Race Director, and Safety Car deployment system that determines whether drivers live or die when incidents occur.",

      "FFF1D6", ACCENT

    ),

    ...spacer(1),

    para("TrackSentinel is a real-time AI-powered Race Safety & Incident Intelligence System built on IBM Granite, Docling, and Langflow. It monitors track-wide sensor feeds, marshal radio comms, onboard camera data, and live telemetry to detect incidents the moment they occur, classify their severity with explainable reasoning, and provide safety-critical decision support to Race Directors and marshals within 2 seconds of incident onset."),

    para("Unlike every competing project in this challenge, TrackSentinel occupies an entirely uncontested problem space — the infrastructure that keeps drivers alive, not just fast. This gives it maximum differentiation on every judging criterion: Innovation, Challenge Fit, Technical Execution, and real-world Feasibility."),

    ...spacer(1),

    threeColTable([

      ["Criterion", "Competing Projects", "TrackSentinel", true],

      ["Domain", "Race strategy / telemetry (crowded)", "Safety & incident response (untouched)"],

      ["Stakeholders", "Race engineers, fans", "Race Directors, marshals, FIA"],

      ["Real-world impact", "Seconds on lap time", "Preventing fatal accidents"],

      ["IBM tool integration", "Granite for strategy text", "Granite + Docling + Langflow pipeline"],

      ["Explainability angle", "Strategy explanation", "Safety-critical XAI decisions"],

    ]),



    ...spacer(2),

    h1("2. Problem Statement"),

    h2("2.1 The Safety Gap in Motorsport AI"),

    para("Modern Formula 1 generates over 1,500 data points per second per car. Race engineers have access to advanced analytics platforms. Yet the safety infrastructure — marshals, race control, the Virtual Safety Car system — still relies heavily on human observation, voice radio, and reactive decision-making."),

    para("When an incident occurs on track, the current workflow is:"),

    bullet("Marshal visually observes or hears an incident"),

    bullet("Marshal radios Race Control"),

    bullet("Race Director reviews camera feeds manually"),

    bullet("Safety Car / Red Flag decision made, typically 30–90 seconds after incident"),

    ...spacer(1),

    calloutBox("The Cost of Delay", "In motorsport, 30–90 seconds is the difference between a recoverable incident and a fatality. Historical F1 safety incidents demonstrate that the first 15 seconds after a crash determine secondary collision risk from other cars travelling at 300+ km/h.", "FFE0E0", "DA1E28"),

    ...spacer(1),

    h2("2.2 Specific Pain Points"),

    bullet("No automated incident detection integrated with race control decision support"),

    bullet("Marshal radio communications are unstructured and hard to analyze in real-time"),

    bullet("Safety Car deployment decisions lack explainable AI assistance"),

    bullet("Debris / fluid detection on track requires human visual confirmation under extreme time pressure"),

    bullet("Incident reports and FIA investigations rely on manual document parsing (stewarding documents, team submissions)"),

    ...spacer(1),

    h2("2.3 Why This Matters for the Challenge"),

    para("The IBM SkillsBuild challenge brief explicitly requires solutions to address real-world problems in the context of F1 racing. TrackSentinel addresses the most consequential real-world problem in all of motorsport: keeping drivers, marshals, and spectators safe. No other submitted project does this."),



    ...spacer(2),

    h1("3. Solution Overview"),

    h2("3.1 What TrackSentinel Does"),

    para("TrackSentinel is a three-layer AI system:"),

    ...spacer(1),

    threeColTable([

      ["Layer", "Component", "Function", true],

      ["Layer 1", "Incident Detection Engine", "Multi-modal sensor fusion detects crashes, debris, oil/water on track within 500ms"],

      ["Layer 2", "Severity Classification Engine", "IBM Granite classifies incident type and severity with explainable reasoning chain"],

      ["Layer 3", "Decision Support Interface", "Race Director dashboard surfaces recommended actions with confidence scores and XAI justification"],

    ]),

    ...spacer(1),

    h2("3.2 Core User Personas"),

    bullet("Race Director — receives incident alerts and AI-assisted deployment recommendations (VSC / SC / Red Flag)"),

    bullet("Track Marshal — handheld alert app confirms local observations and receives AI-augmented situation awareness"),

    bullet("FIA Safety Steward — post-race incident review powered by Docling document parsing and Granite analysis"),

    bullet("Broadcast Analyst — real-time incident narration layer for fans (secondary, non-safety audience)"),



    ...spacer(2),

    h1("4. Goals & Success Metrics"),

    h2("4.1 Primary Goals"),

    bullet("Detect and classify track incidents within 2 seconds of onset"),

    bullet("Reduce Race Director decision time from 30–90 seconds to under 10 seconds"),

    bullet("Provide explainable AI reasoning for every safety recommendation"),

    bullet("Demonstrate IBM Granite, Docling, and Langflow integration in a novel, high-stakes domain"),

    ...spacer(1),

    h2("4.2 KPIs"),

    twoColTable([

      ["Metric", "Target", true],

      ["Incident detection latency", "< 500ms from sensor data"],

      ["Classification accuracy (simulated)", "> 90% on historical incident dataset"],

      ["Race Director decision time reduction", "> 60% vs. baseline"],

      ["Explainability completeness", "100% of recommendations include reasoning chain"],

      ["Langflow pipeline uptime", "> 99.9% during simulated race window"],

      ["Document parsing accuracy (Docling)", "> 95% on FIA stewarding documents"],

    ]),



    ...spacer(2),

    h1("5. Features & User Stories"),

    h2("5.1 Feature Set"),

    ...spacer(1),

    calloutBox("Core Feature 1: Real-Time Incident Detection (RTID)", "Fuses telemetry data (sudden G-force anomalies, speed drops, steering lock), GPS position data, and simulated marshal radio transcripts to detect incidents in real time. IBM Granite processes structured + unstructured inputs via a Langflow orchestration pipeline.", IBM_LIGHT_BLUE, IBM_BLUE),

    ...spacer(1),

    calloutBox("Core Feature 2: Severity Classification with XAI (SCXAI)", "When an incident is detected, IBM Granite classifies it (minor contact / retirement / barrier impact / fire / marshal exposure risk) and generates an explainable natural-language reasoning chain. Output: 'Incident classified as HIGH SEVERITY — Barrier impact at T12, car stationary, marshal Zone 7 exposed to oncoming traffic. Recommended: Immediate VSC deployment.'", IBM_LIGHT_BLUE, IBM_BLUE),

    ...spacer(1),

    calloutBox("Core Feature 3: Document Intelligence Layer (Docling)", "Parses FIA stewarding documents, incident reports, and historical race notes using Docling. Granite then contextualizes current incidents against historical precedent to improve classification confidence and provide stewards with comparable case histories.", IBM_LIGHT_BLUE, IBM_BLUE),

    ...spacer(1),

    calloutBox("Core Feature 4: Race Director Decision Interface", "A live web dashboard for Race Directors showing: incident heatmap, AI-recommended response (with confidence %, XAI reasoning), countdown timer for recommended action window, and one-click confirmation to log decision vs. AI recommendation.", IBM_LIGHT_BLUE, IBM_BLUE),

    ...spacer(1),

    h2("5.2 User Stories"),

    twoColTable([

      ["User Story", "Acceptance Criteria", true],

      ["As a Race Director, I want to receive an alert within 2 seconds of a detected incident so I can initiate the safety response before secondary incidents occur.", "System triggers push notification and dashboard alert within 2s of anomaly threshold breach"],

      ["As a Race Director, I want to see an AI-recommended response with a confidence score so I can make an informed decision quickly.", "Dashboard shows VSC/SC/Red Flag recommendation with %, XAI reasoning, and historical precedent"],

      ["As a marshal, I want to receive location-specific alerts on my device so I know when I need to take cover or respond.", "Marshal app sends zone-specific push within 3s of incident detection near that zone"],

      ["As an FIA steward, I want to query past incident reports using natural language so I can find comparable precedents quickly.", "Docling-parsed document store returns relevant precedents within 5s of query"],

      ["As a fan/broadcast analyst, I want real-time AI commentary on safety interventions so I understand what's happening on track.", "Secondary broadcast layer generates plain-English incident summaries with < 5s lag"],

    ]),



    ...spacer(2),

    h1("6. Competitive Differentiation"),

    para("A clear-eyed analysis of all competing projects in the IBM SkillsBuild May Challenge:"),

    ...spacer(1),

    new Table({

      width: { size: 9360, type: WidthType.DXA },

      columnWidths: [2800, 2000, 1600, 2960],

      rows: [

        ["Project", "Domain", "Gap", "TrackSentinel Advantage", true],

        ["ApexIQ / ApexPredict", "Pit strategy", "Strategy only", "Safety-critical domain, higher stakes"],

        ["OVERRIDE", "Hybrid energy", "Engineer-facing", "Director/marshal-facing, life-safety"],

        ["Cortex / NeuroPit", "Driver biometrics", "Single driver", "Track-wide multi-actor system"],

        ["RaceMind / PC AI", "Telemetry strategy", "Telemetry only", "Multi-modal + document intelligence"],

        ["PitWall", "GoPro video", "Post-lap review", "Real-time, sub-second response"],

        ["RaceLens XAI", "General XAI", "Generic XAI", "Domain-specific safety XAI"],

      ].map(([c1, c2, c3, c4, header]) => new TableRow({

        children: [c1, c2, c3, c4].map((text, i) => new TableCell({

          borders,

          width: { size: [2800, 2000, 1600, 2960][i], type: WidthType.DXA },

          shading: { fill: header ? IBM_BLUE : (i === 0 ? LIGHT_GRAY : "FFFFFF"), type: ShadingType.CLEAR },

          margins: { top: 80, bottom: 80, left: 120, right: 120 },

          children: [new Paragraph({ children: [new TextRun({ text, font: "Arial", size: 18, bold: !!header, color: header ? "FFFFFF" : IBM_DARK })] })]

        }))

      }))

    }),



    ...spacer(2),

    h1("7. IBM Technology Integration"),

    h2("7.1 IBM Granite"),

    para("IBM Granite is the core intelligence layer for TrackSentinel, used across three distinct tasks:"),

    bullet("Incident Classification — Granite processes structured telemetry + unstructured radio transcripts to classify incident type and severity"),

    bullet("Explainable Reasoning — Granite generates natural-language reasoning chains for every classification decision, satisfying the judges' emphasis on explainability"),

    bullet("Historical Context — Granite queries parsed FIA document embeddings to surface comparable historical incidents"),

    ...spacer(1),

    h2("7.2 IBM Docling"),

    para("Docling parses the FIA's official document corpus:"),

    bullet("Stewarding decisions and penalties (PDF/HTML)"),

    bullet("Race incident reports and summaries"),

    bullet("Technical regulations relevant to safety car procedures"),

    para("Parsed documents are embedded into a vector store, enabling semantic retrieval by Granite during incident analysis."),

    ...spacer(1),

    h2("7.3 Langflow"),

    para("Langflow orchestrates the full TrackSentinel pipeline as a visual, auditable flow:"),

    bullet("Sensor Data Ingest Node → Anomaly Detection Node → Granite Classification Node → XAI Reasoning Node → Dashboard Output Node"),

    bullet("Document Query Flow: User Query → Docling Parser → Vector Retrieval → Granite Synthesis → Response"),

    para("The visual Langflow pipeline serves as the clearest possible demonstration of technical execution for judges."),



    ...spacer(2),

    h1("8. Constraints & Assumptions"),

    h2("8.1 Constraints"),

    bullet("Prototype will use simulated/synthetic telemetry data (real F1 data is proprietary)"),

    bullet("Marshal radio transcripts will be synthetic but structured to match real F1 radio patterns"),

    bullet("Must use at least one IBM technology (Granite, Langflow, or Docling) — TrackSentinel uses all three"),

    bullet("Submission includes GitHub repo, 3-minute video, and functioning prototype"),

    ...spacer(1),

    h2("8.2 Assumptions"),

    bullet("Judges value novel, uncontested problem spaces over incremental improvements to crowded domains"),

    bullet("Real-world viability (FIA adoption potential) will differentiate on the Feasibility criterion"),

    bullet("IBM tools integration depth will score highly on Technical Execution"),



    ...spacer(2),

    h1("9. Roadmap"),

    twoColTable([

      ["Phase", "Deliverable", true],

      ["Phase 1 (Days 1–3)", "Langflow pipeline skeleton + Granite incident classification proof-of-concept with synthetic telemetry"],

      ["Phase 2 (Days 4–6)", "Docling integration: parse 20+ FIA stewarding documents, build vector store, enable Granite retrieval"],

      ["Phase 3 (Days 7–9)", "Race Director dashboard (React/Next.js) with live incident feed, XAI reasoning panel, confidence scores"],

      ["Phase 4 (Days 10–11)", "Marshal mobile alert prototype, demo video, README, GitHub cleanup"],

      ["Phase 5 (Day 12)", "Final submission: video, GitHub, platform submission"],

    ]),



    ...spacer(2),

    h1("10. Risk Register"),

    threeColTable([

      ["Risk", "Likelihood", "Mitigation", true],

      ["Synthetic data doesn't reflect real F1 sensor patterns", "Medium", "Use publicly available F1 telemetry datasets (FastF1 library) for realistic simulation"],

      ["Granite classification accuracy below 90% on first pass", "Medium", "Iterative prompt engineering + few-shot examples from parsed FIA documents"],

      ["Langflow pipeline latency too high for 2s target", "Low", "Async processing + caching for repeated incident patterns"],

      ["Scope too ambitious for challenge timeline", "Medium", "Phase 1-2 alone (detection + classification) sufficient for a compelling demo"],

    ]),



    new Paragraph({ children: [new PageBreak()] }),

    new Paragraph({

      alignment: AlignmentType.CENTER,

      spacing: { before: 400, after: 0 },

      children: [new TextRun({ text: "End of Product Requirements Document", font: "Arial", size: 20, color: "8D8D8D", italics: true })]

    })

  ]

};



const doc = new Document({

  numbering: {

    config: [

      {

        reference: "bullets",

        levels: [{ level: 0, format: LevelFormat.BULLET, text: "\u2022", alignment: AlignmentType.LEFT,

          style: { paragraph: { indent: { left: 720, hanging: 360 } } } }]

      },

      {

        reference: "sub-bullets",

        levels: [{ level: 0, format: LevelFormat.BULLET, text: "\u25E6", alignment: AlignmentType.LEFT,

          style: { paragraph: { indent: { left: 1080, hanging: 360 } } } }]

      },

    ]

  },

  styles: {

    default: { document: { run: { font: "Arial", size: 22 } } },

    paragraphStyles: [

      { id: "Heading1", name: "Heading 1", basedOn: "Normal", next: "Normal", quickFormat: true,

        run: { size: 36, bold: true, font: "Arial" },

        paragraph: { spacing: { before: 400, after: 160 }, outlineLevel: 0 } },

      { id: "Heading2", name: "Heading 2", basedOn: "Normal", next: "Normal", quickFormat: true,

        run: { size: 26, bold: true, font: "Arial" },

        paragraph: { spacing: { before: 320, after: 120 }, outlineLevel: 1 } },

      { id: "Heading3", name: "Heading 3", basedOn: "Normal", next: "Normal", quickFormat: true,

        run: { size: 22, bold: true, font: "Arial" },

        paragraph: { spacing: { before: 240, after: 80 }, outlineLevel: 2 } },

    ]

  },

  sections: [coverSection, mainSection]

});



Packer.toBuffer(doc).then(buf => {

  fs.writeFileSync('/home/claude/TrackSentinel_PRD.docx', buf);

  console.log('PRD done');

});