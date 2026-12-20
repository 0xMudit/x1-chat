const TOKEN = /(\[[^\]]+\]\([^)]+\)|`[^`]+`|\*\*[^*]+\*\*)/g;

export default function Inline({ text }: { text: string }) {
  const parts = text.split(TOKEN).filter((part) => part !== "");
  return (
    <>
      {parts.map((part, index) => {
        const link = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
        if (link) {
          const [, label, href] = link;
          const external = /^https?:\/\//.test(href);
          return (
            <a
              key={index}
              href={href}
              {...(external ? { target: "_blank", rel: "noreferrer" } : {})}
            >
              {label}
            </a>
          );
        }
        const code = part.match(/^`([^`]+)`$/);
        if (code) return <code key={index}>{code[1]}</code>;
        const bold = part.match(/^\*\*([^*]+)\*\*$/);
        if (bold) return <strong key={index}>{bold[1]}</strong>;
        return <span key={index}>{part}</span>;
      })}
    </>
  );
}
