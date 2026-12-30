describe("VibeGov site smoke test", () => {
  it("connects the V2 adoption prompt, standard, records and retrospective", () => {
    cy.visit("/");
    cy.contains("Try VibeGov V2").should("be.visible");
    cy.contains("Adopt VibeGov V2 from").should("be.visible");
    cy.visit("/docs/standard");
    cy.contains("h1", "VibeGov Core Standard").should("be.visible");
    cy.get("#one-prompt-adoption").should("exist");
    cy.request("/v2/core.json").its("body.requirements").should("have.length", 12);
    cy.contains("2.0-draft.3").should("be.visible");
    cy.request("/v2/conformance.json").its("body").should((cases) => {
      const ids = Array.from({length: 64}, (_, i) => "VC-" + String(i + 1).padStart(2, "0"));
      expect(cases.map(item => item.id)).to.deep.equal(ids);
    });
    cy.request("/v2/work.schema.json").its("body.properties.version.const").should("eq", "2.0-draft.3");
    cy.request("/v2/assurance.html").its("body").should((html) => {
      expect(html).to.include("Assurance record");
      for (let i = 0; i <= 6; i++) expect(html).to.include("<dt>E" + i + "</dt>");
    });
    cy.contains("a", "Year in review").click();
    cy.contains("h1", "The morning after the agent finished").should("be.visible");
    cy.contains("a", "VibeGov V2 working draft").click();
    cy.url().should("include", "/docs/standard");
  });

  it("loads homepage and core docs links", () => {
    cy.visit("/");
    cy.contains("VibeGov").should("be.visible");
    cy.contains("Governed delivery in practice").should("be.visible");
    cy.contains('"Add Google login."').should("be.visible");
    cy.contains("repo-local governance framework").should("be.visible");
    cy.contains("Who VibeGov is for").should("be.visible");
    cy.contains("Teams using AI coding agents on real repositories.")
      .should("be.visible");
    cy.contains("Probably overkill").should("be.visible");
    cy.contains("Quick paths").should("be.visible");
    cy.contains("Bootstrap Init Prompt (BI)").should("be.visible");
    cy.contains("Run VibeGov bootstrap in mode: init.")
      .should("be.visible");
    cy.contains("Choose Your Path").click();
    cy.url().should("include", "/docs/choose-your-path");
    cy.contains("I want to install VibeGov in a repo").should("be.visible");
    cy.contains("I want to turn human feedback into ready work").should("be.visible");
    cy.contains("I want to know which role pack to use").should("be.visible");
    cy.visit("/docs/start-here");
    cy.contains("h1", "Start Here").should("be.visible");
    cy.contains("The smallest useful adoption path").should("be.visible");
    cy.visit("/docs/intro");
    cy.contains("h1", "Overview").should("be.visible");
    cy.contains("repo-local governance framework").should("be.visible");
    cy.contains("Why VibeGov exists").should("be.visible");
    cy.visit("/docs/glossary");
    cy.url().should("include", "/docs/glossary");
    cy.contains("Core delivery terms").should("be.visible");
    cy.contains("Spec binding").should("be.visible");
    cy.visit("/docs/content-status-model");
    cy.url().should("include", "/docs/content-status-model");
    cy.contains("Canonical contract").should("be.visible");
    cy.contains("Runtime-specific profile").should("be.visible");
    cy.visit("/docs/vibegov-vs-agent-rules");
    cy.contains("VibeGov vs Agent Rules, Prompts, and Frameworks")
      .should("be.visible");
    cy.contains("VibeGov vs AGENTS.md").should("be.visible");
    cy.contains("Provider rules are tool-specific.").should("be.visible");
    cy.contains("Contribute").should("be.visible");
    cy.visit("/docs/governed-delivery-example");
    cy.contains("main h1", "Governed Delivery Example").should("be.visible");
    cy.contains("a.menu__link--active", "Governed Delivery Example").scrollIntoView().should("be.visible");
    cy.contains("The same request becomes a governed delivery path").should("be.visible");
    cy.visit("/docs/bootstrap");
    cy.contains("TLDR").should("be.visible");
    cy.contains("This TLDR is orientation only").should("be.visible");
    cy.contains("Runtime and Harness Profiles").scrollIntoView().should("be.visible");
    cy.visit("/docs/runtime-and-harness-profiles");
    cy.contains("They are adapters and examples").should("be.visible");
    cy.get("main").contains("Harness Profile: Codex").should("be.visible");
    cy.visit("/docs/evidence-examples");
    cy.contains("Weak vs strong evidence").should("be.visible");
    cy.contains("Feedback Intake evidence").should("be.visible");
    cy.contains("Release-readiness evidence").should("be.visible");
    cy.visit("/docs/content-style-guide");
    cy.contains("Content Style Guide").scrollIntoView().should("be.visible");
    cy.contains("PR Review Checklist").scrollIntoView().should("be.visible");
  });

  it("shows role-selection guidance without hiding role bootstrap cards", () => {
    cy.visit("/roles");
    cy.contains("Start with the smallest useful role set").should("be.visible");
    cy.contains("Solo or simple repo").should("be.visible");
    cy.contains("Planner, Developer, Verifier, Maintainer").should("be.visible");
    cy.contains("Choose by job, not by team size").should("be.visible");
    cy.contains("Development").should("be.visible");
    cy.contains("Feedback Intake").should("be.visible");
    cy.contains("Copy bootstrap prompt").should("be.visible");
    cy.contains("Manifest JSON").should("be.visible");
  });

  it("opens the hosted Trail Guide example and renders its review tools", () => {
    cy.visit("/examples/trail-guide/dashboard.html");
    cy.contains("main h1", /^Review dashboard$/).should("be.visible");
    cy.contains("main a", /^Open Build Plan$/).click();
    cy.location("pathname").should("match", /^\/examples\/trail-guide\/build-plan(?:\.html)?$/);
    cy.contains("main h1", /^Build Plan$/).should("be.visible");
    cy.get("svg.gantt .arrow path").should("have.length", 4);

    cy.get('nav[aria-label="Review tools"]').contains("a", /^Design System$/).click();
    cy.location("pathname").should("match", /^\/examples\/trail-guide\/design-system(?:\.html)?$/);
    cy.contains("main h1", /^Design System$/).should("be.visible");
    cy.get('.ds-sidebar input[aria-label="Primary seed"]').should("be.visible");
    cy.get('header button[data-theme-toggle="dark"]').should("be.visible");
  });
});
