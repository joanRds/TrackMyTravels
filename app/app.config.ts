export default defineAppConfig({
  ui: {
    colors: {
      primary: 'sand',
      secondary: 'teal',
      neutral: 'petrol',
    },
    button: { slots: { base: 'cursor-pointer' } },
    toast: { slots: { root: 'ring-1 ring-(--ui-border)' } },
  },
})
