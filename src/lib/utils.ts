import { createCn } from "cn/config";

// Without this, cn reads `text-body` as a colour and drops `text-primary-foreground`.
export const cn = createCn({
  extend: {
    classGroups: {
      "font-size": [
        {
          text: ["display", "title", "body", "body-s", "label", "caption"],
        },
      ],
    },
  },
});
