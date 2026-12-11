package corpus

import (
	"strings"
	"testing"
)

func TestMailtoMentionTwin(t *testing.T) {
	const plain = "Hi @Ada Example <ada@example.test>\n\nThanks for checking.\n\nThe greenhouse inventory needs one more review before the carts leave on Friday. Please check every numbered crate against the list and flag any labels that need printing.\n\nCheers,\nRowan Example"
	const raw = `<div dir="ltr">Hi <a class="gmail_plusreply" href="mailto:ada@example.test" tabindex="-1">@Ada Example</a> <div><p>Thanks for checking.</p><p>The greenhouse inventory needs one more review before the carts leave on Friday. Please check every numbered crate against the list and flag any labels that need printing.</p><div>Cheers,</div><div><span style="background-color:transparent">Rowan Example</span></div></div></div>` + mentionHistory
	quote := strings.Replace(plain, "<ada@example.test>", "<mailto:ada@example.test>", 1)
	a, b := mentionCopies()
	a.bodyHTML = raw
	reduceTwinBody(&a, plain)
	reduceTwinBody(&b, quote)
	withoutProof := a
	withoutProof.plain = ""
	if why, ok := twinnable(withoutProof, b); ok || !strings.Contains(why, "not its opening") {
		t.Fatalf("fixture did not reproduce the opening refusal: %q", why)
	}
	for name, changed := range map[string]string{
		"wrong address": strings.Replace(quote, "ada@example.test", "other@example.test", 1),
		"changed label": strings.Replace(quote, "@Ada Example", "@Ava Example", 1),
		"edited reply":  strings.Replace(quote, "Friday", "Monday", 1),
		"query":         strings.Replace(quote, "example.test>", "example.test?subject=Other>", 1),
	} {
		t.Run(name, func(t *testing.T) {
			edited := b
			reduceTwinBody(&edited, changed)
			if _, ok := twinnable(a, edited); ok {
				t.Fatal("changed quote matched")
			}
		})
	}
	for name, markup := range map[string]string{
		"hidden span":    strings.Replace(raw, "background-color:transparent", "display:none", 1),
		"extra style":    strings.Replace(raw, "background-color:transparent", "background-color:transparent;display:none", 1),
		"word split":     strings.Replace(raw, "The greenhouse", `The green<span style="background-color:transparent">house</span>`, 1),
		"repaired block": strings.Replace(raw, "<p>Thanks for checking.</p>", "<p><div>Thanks for checking.</div></p>", 1),
	} {
		t.Run(name, func(t *testing.T) {
			if _, ok := mentionPlainHTML(markup); ok {
				t.Fatal("unproven presentation admitted")
			}
		})
	}
	literal := a
	literal.bodyHTML = `<div>Badge &lt;desk@example.test&gt; ready.</div>` + raw
	reduceTwinBody(&literal, "Badge <desk@example.test> ready.\n"+plain)
	sameLiteral := b
	reduceTwinBody(&sameLiteral, "Badge <desk@example.test> ready.\n"+quote)
	if !plainTwinnable(literal, sameLiteral) {
		t.Fatal("fixture did not prove the unchanged literal address")
	}
	reduceTwinBody(&sameLiteral, "Badge <mailto:desk@example.test> ready.\n"+quote)
	if sameLiteral.plain == "" || plainTwinnable(literal, sameLiteral) {
		t.Fatal("scheme addition outside an HTML mention was ignored")
	}

	s := open(t)
	author := person(t, s, "rowan@example.test", "Rowan Example")
	mailbox, err := s.Put(Entry{Source: SourceMail, ExtID: a.ext, TS: a.wall, PersonID: author, Container: a.container, BodyText: plain, BodyHTML: raw}, &Mail{MessageID: "<mention@example.test>"}, []Attachment{{Name: "inventory.csv", Mime: "text/csv"}})
	if err != nil {
		t.Fatal(err)
	}
	if got, ok, err := FindTwin(s, author, b.wall, quote, "", a.container); err != nil || !ok || got != mailbox.ID {
		t.Fatalf("ingest: id=%d matched=%v error=%v", got, ok, err)
	}
	if _, _, err := s.PutQuoted(Entry{Source: SourceMail, ExtID: b.ext, TS: b.wall, PersonID: author, Container: b.container, BodyText: quote}); err != nil {
		t.Fatal(err)
	}
	for _, apply := range []bool{false, true} {
		plan, err := CollapseTwins(s, apply)
		if err != nil || plan.Removed != 1 || plan.Collapse[0].Keep != mailbox.ID {
			t.Fatalf("repair apply=%v: removed=%d error=%v", apply, plan.Removed, err)
		}
	}
	var html string
	if err := s.db.QueryRow(`select body_html from entries where id=?`, mailbox.ID).Scan(&html); err != nil || html != raw {
		t.Fatal("stored original HTML changed", err)
	}
}
