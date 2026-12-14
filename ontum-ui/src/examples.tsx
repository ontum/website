import * as React from "react";
import { Button, Badge, Stat, Card, Section, Heading, Hero, Bento, BentoTile, MediaFrame, Mark, Field, Callout, Quote, Header, Footer, Logo } from "./index.js";

const variants = ["primary", "secondary", "ghost", "mark"] as const;
const sizes = ["sm", "md", "lg"] as const;
const tones = ["neutral", "live", "warn", "error", "paused"] as const;

export const ButtonExample = () => (
  <div style={{ display: "grid", gap: 8 }}>
    {sizes.map((s) => (
      <div key={s} style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        {variants.map((v) => <Button key={v} variant={v} size={s}>{v} {s}</Button>)}
      </div>
    ))}
    <div><Button href="#" variant="mark">As a link</Button> <Button disabled>Disabled</Button> <Button href="#" disabled>Disabled link</Button></div>
  </div>
);

export const BadgeExample = () => (
  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
    {tones.map((t) => <Badge key={t} tone={t}>{t}</Badge>)}
  </div>
);

export const StatExample = () => (
  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 14 }}>
    <Stat label="Learners" value="12,480" delta="+8% this month" />
    <Stat label="Boxes online" value="212" delta="+14 this week" tone="good" />
    <Stat label="Sync failures" value="3" delta="2 need attention" tone="warn" />
  </div>
);

const grid = { display: "grid", gap: 14 } as const;
const navLinks = [{ href: "#kul", label: "Kul" }, { href: "#deployments", label: "Deployments" }, { href: "#about", label: "About" }, { href: "#contact", label: "Contact" }];
const footerColumns = [
  { title: "Product", links: [{ href: "#kul", label: "Kul" }, { href: "#onboardai", label: "OnBoardAI" }] },
  { title: "Company", links: [{ href: "#about", label: "About Ontum" }, { href: "#contact", label: "Contact" }] },
];
const legal = "© Ontum Education Private Limited. Kul means to include.";
const quote = "It's [Kul] a very good initiative, since we can easily access information. In addition to that, it has made our work easy.";

export const CardExample = () => (
  <div style={{ ...grid, gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))" }}>
    <Card as="article">
      <Heading level={3} size="md" eyebrow="Pilot">Jinja, Uganda</Heading>
      <p style={{ margin: "10px 0 0" }}>Four schools, teacher training, completed offline. <Badge tone="live">Live</Badge></p>
    </Card>
    <Card href="#deployments" padding="lg"><strong>Whole card is a link</strong><br />Read the Jinja story</Card>
  </div>
);

export const SectionExample = () => (
  <div style={grid}>
    {(["paper", "white", "indigo"] as const).map((t) => (
      <Section key={t} tone={t} width="narrow"><Heading size="md" eyebrow="Section" lede={`tone="${t}"`}>A page band</Heading></Section>
    ))}
  </div>
);

export const HeadingExample = () => (
  <div style={grid}>
    <Heading level={1} size="display" eyebrow="Kul by Ontum" lede="Kul is a box that turns any classroom into a connected classroom, without a connection.">
      Learning infrastructure that needs <Mark>no infrastructure</Mark>
    </Heading>
    <Heading level={2} size="lg">Same outline level, smaller size</Heading>
  </div>
);

export const HeroExample = () => (
  <Hero>
    <div>
      <Heading level={1} size="hero" lede="Technology for learners the internet has not reached.">Learning with or <Mark>without internet.</Mark></Heading>
      <p><Button variant="mark" size="lg" href="#">Talk to us</Button></p>
    </div>
    <div>Media goes here.</div>
  </Hero>
);

export const BentoExample = () => (
  <Bento>
    <BentoTile span="2x2" tone="sky" href="#" title="Kul"><p>A palm-sized box with its own Wi-Fi.</p></BentoTile>
    <BentoTile span="2x1" tone="indigo" href="#" title="OnBoardAI"><p>A mentor-led AI learning program.</p></BentoTile>
    <BentoTile span="1x1" tone="mint" title="Kavach"><p>Device control.</p></BentoTile>
    <BentoTile span="1x1" tone="sand" title="FinanceShield"><p>Part of Kavach.</p></BentoTile>
  </Bento>
);

export const MediaFrameExample = () => (
  <MediaFrame ratio="16x9" caption="Kul box with a TV and a phone (render)"><div style={{ background: "var(--ontum-surface-sunk)" }} /></MediaFrame>
);

export const MarkExample = () => <p style={{ margin: 0, fontSize: 18 }}>Bringing the disconnected into the <Mark>community of learning</Mark>.</p>;

export const FieldExample = () => (
  <form style={{ ...grid, maxWidth: 420 }}>
    <Field id="ex-name" label="Your name" name="name" autoComplete="name" />
    <Field id="ex-email" label="Work email" name="email" type="email" hint="We reply within two working days." placeholder="you@school.org" />
    <Field id="ex-msg" label="How many learners do you want to reach?" multiline error="Tell us roughly how many learners." />
  </form>
);

export const CalloutExample = () => (
  <div style={grid}>
    <Callout tone="info" title="1 phone / 0 internet">One phone hosts the hotspot. Learners connect on their own devices and need no data plan.</Callout>
    <Callout tone="ok" title="Synced">Progress from 212 boxes reached the cloud.</Callout>
    <Callout tone="warn" title="Check the box">Three boxes have not synced this week.</Callout>
    <Callout tone="error" title="Sync failed">The upload was rejected. Try again on a stable connection.</Callout>
  </div>
);

export const QuoteExample = () => (
  <Quote name="Basilica Joy" org="St. Patrick Primary School, Jinja">{quote}</Quote>
);

export const HeaderExample = () => (
  <Header links={navLinks} current="#kul" cta={<Button href="#contact" variant="mark" size="sm">Talk to us</Button>} />
);

export const FooterExample = () => <Footer columns={footerColumns} legal={legal} />;

export const LogoExample = () => (
  <div style={{ display: "flex", gap: 24, alignItems: "center" }}>
    <Logo style={{ height: 40 }} />
    <div style={{ background: "var(--ontum-indigo-900)", color: "var(--ontum-white)", padding: 16, borderRadius: 10 }}><Logo style={{ height: 40, display: "block" }} /></div>
  </div>
);

/** The marketing-site composition: header, hero, stats, testimonial, form, footer. */
export const KitchenSinkExample = () => (
  <div className="sink">
    <Header links={navLinks} current="#kul" cta={<Button href="#contact" variant="mark" size="sm">Talk to us</Button>} />
    <Section tone="indigo" width="wide">
      <Heading level={1} size="display" eyebrow="Kul by Ontum" lede="Kul is a box that turns any classroom into a connected classroom, without a connection.">
        Learning infrastructure that needs <Mark>no infrastructure</Mark>
      </Heading>
      <p style={{ display: "flex", gap: 10, flexWrap: "wrap", margin: "24px 0 0" }}>
        <Button href="#contact" variant="mark" size="lg">Talk to us</Button>
        <Button href="#kul" variant="ghost" size="lg">See how Kul works</Button>
      </p>
      <div style={{ ...grid, gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", marginTop: 32 }}>
        <Field id="ks-band-email" label="Work email" type="email" hint="We reply within two working days." error="Enter a valid email." />
        <Callout tone="info" title="1 phone / 0 internet">One phone hosts the hotspot. Learners need no data plan.</Callout>
        <Stat label="Hotspot host" value="1 phone" delta="0 internet needed" tone="warn" />
      </div>
    </Section>
    <Section tone="white" width="wide">
      <div style={{ ...grid, gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))" }}>
        <Stat label="Hotspot host" value="1 phone" delta="0 internet needed" tone="good" />
        <Stat label="Chapters" value="1,899" delta="curriculum-aligned" />
        <Stat label="Indian states" value="10+" delta="via Kosh" />
        <Stat label="Jinja pilot" value="4 schools" delta="Uganda, 2025" />
      </div>
    </Section>
    <Section tone="paper">
      <div style={{ ...grid, gap: 24 }}>
        <Quote name="Basilica Joy" org="St. Patrick Primary School, Jinja">{quote}</Quote>
        <Callout tone="info" title="Learning infrastructure that needs no infrastructure">Everything runs offline on the box. Progress syncs when it next reaches a connection.</Callout>
      </div>
    </Section>
    <Section tone="white" width="narrow">
      <form style={grid}>
        <Heading size="lg" lede="Tell us about your classrooms and we will reply.">Talk to us</Heading>
        <Field id="ks-name" label="Your name" name="name" autoComplete="name" />
        <Field id="ks-email" label="Work email" name="email" type="email" hint="We reply within two working days." />
        <Field id="ks-msg" label="How many learners do you want to reach?" multiline error="Tell us roughly how many learners." />
        <div><Button type="submit">Send</Button></div>
      </form>
    </Section>
    <Footer columns={footerColumns} legal={legal} />
  </div>
);

export const CssOnlyExample = () => (
  <div style={grid}>
    <nav className="ot-breadcrumb" aria-label="Breadcrumb">
      <ol className="ot-breadcrumb__list">
        <li><a className="ot-breadcrumb__link" href="#top">Home</a></li>
        <li><a className="ot-breadcrumb__link" href="#top">Products</a></li>
        <li aria-current="page">Kul</li>
      </ol>
    </nav>
    <div className="ot-faq">
      <details className="ot-faq__item" open><summary className="ot-faq__q">How does Kul work without internet?</summary><p className="ot-faq__a">The box makes its own Wi-Fi hotspot and learners use the browser on their own phones.</p></details>
      <details className="ot-faq__item"><summary className="ot-faq__q">What does it cost?</summary><p className="ot-faq__a">From a per-box price. Talk to us.</p></details>
    </div>
  </div>
);

export const examples = {
  Button: ButtonExample, Badge: BadgeExample, Stat: StatExample, Card: CardExample, Section: SectionExample,
  Heading: HeadingExample, Hero: HeroExample, Bento: BentoExample, MediaFrame: MediaFrameExample, Mark: MarkExample, Field: FieldExample, Callout: CalloutExample, Quote: QuoteExample,
  Header: HeaderExample, Footer: FooterExample, Logo: LogoExample, "FAQ and breadcrumb (CSS only)": CssOnlyExample, "Kitchen sink": KitchenSinkExample,
};
