import projekt from "./eslint.config.mjs";

const prepovedi = ["skip", "only"].flatMap(metoda => {
  const klic = 'CallExpression[callee.type="MemberExpression"][callee.object.name=/^(it|test|describe)$/]';
  const message = metoda === "skip" ? "Odstrani preskok testa." : "Odstrani izključno izvajanje testa.";
  return [
    { selector: klic + `[callee.computed=false][callee.property.name="${metoda}"]`, message },
    { selector: klic + `[callee.computed=true][callee.property.value="${metoda}"]`, message }
  ];
});

export default [
  ...projekt,
  {
    files: ["**/*.ts", "**/*.tsx"],
    linterOptions: { noInlineConfig: true },
    rules: {
      "no-unreachable": "error",
      "no-ex-assign": "error",
      "no-useless-catch": "error",
      "no-unsafe-finally": "error",
      "no-unused-vars": "off",
      "@typescript-eslint/no-unused-vars": "error",
      complexity: ["error", 15],
      "no-restricted-syntax": ["error",
        { selector: "CatchClause[body.body.length=0]", message: "Obravnava izjeme je prazna." },
        {
          selector: "ThrowStatement > :matches(NewExpression, CallExpression)[callee.name='Error'][arguments.0.value=/^(TODO|Not implemented|Ni implementirano)$/i]",
          message: "Dokončaj implementacijo."
        },
        ...prepovedi
      ]
    }
  }
];
