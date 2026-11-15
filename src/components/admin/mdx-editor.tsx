"use client";

/**
 * MDXEditor inner component — only ever imported client-side through
 * rich-text-editor.tsx (next/dynamic, ssr:false), because MDXEditor touches
 * browser APIs during import. §S7 task 1 (rich Bengali text editing).
 *
 * `initialMarkdown` is read at mount time only; content flows editor →
 * parent via onChange. The parent remounts the editor (key prop) whenever a
 * different section is opened, which keeps the markdown prop stable while
 * editing and avoids MDXEditor's unsupported-prop-update path.
 */
import { useEffect, useRef, type Ref } from "react";
import {
  MDXEditor as Editor,
  type MDXEditorMethods,
  BoldItalicUnderlineToggles,
  BlockTypeSelect,
  CodeToggle,
  CreateLink,
  headingsPlugin,
  imagePlugin,
  linkDialogPlugin,
  linkPlugin,
  listsPlugin,
  markdownShortcutPlugin,
  quotePlugin,
  Separator,
  thematicBreakPlugin,
  InsertThematicBreak,
  ListsToggle,
  toolbarPlugin,
  UndoRedo,
} from "@mdxeditor/editor";
import "@mdxeditor/editor/style.css";

export type MdxEditorInnerProps = {
  initialMarkdown: string;
  onChange: (markdown: string) => void;
};

export default function MDXEditorInner({ initialMarkdown, onChange }: MdxEditorInnerProps) {
  const methodsRef = useRef<MDXEditorMethods | null>(null);

  // Keep the latest onChange without re-subscribing the editor.
  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  return (
    <Editor
      ref={methodsRef as Ref<MDXEditorMethods>}
      className="fabss-mdx"
      markdown={initialMarkdown}
      onChange={(markdown) => onChangeRef.current(markdown ?? "")}
      plugins={[
        headingsPlugin(),
        listsPlugin(),
        quotePlugin(),
        thematicBreakPlugin(),
        markdownShortcutPlugin(),
        linkPlugin(),
        linkDialogPlugin(),
        imagePlugin(),
        toolbarPlugin({
          toolbarContents: () => (
            <>
              <UndoRedo />
              <Separator />
              <BlockTypeSelect />
              <BoldItalicUnderlineToggles />
              <CodeToggle />
              <Separator />
              <ListsToggle />
              <Separator />
              <CreateLink />
              <InsertThematicBreak />
            </>
          ),
        }),
      ]}
    />
  );
}
