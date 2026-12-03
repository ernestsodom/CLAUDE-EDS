// Concurso inicial (se carga solo la primera vez que arranca el servidor).
// Las imágenes se agregan desde el panel de administración.
const Q = (text, options, correctIndex, time = 20) => ({
  text, image: null, time,
  options: options.map((t, i) => ({ text: t, image: null, correct: i === correctIndex })),
});

let n = 0;
const quiz = {
  id: 'camping',
  title: '¿Cuánto sabes sobre el Camping?',
  createdAt: Date.now(),
  updatedAt: Date.now(),
  questions: [
    Q('¿Cómo se llama el Negro?', ['Sebastian', 'Mister X', 'Norberto', 'Roberto'], 3),
    Q('¿Cuántas personas somos en el Camping?', ['Muchas', '128', '118', '132'], 3),
    Q('¿La persona más joven del camping es?', ['Ana Parker', 'Elisa Cancino', 'Luciano Dominguez', 'Augusta Medina'], 1),
    Q('¿Cuánto mide Edson Jhon?', ['2,30 metros', 'Menos que yo', '1,54 metros', 'Lo suficiente para ser un crack'], 3),
    Q('¿La persona mayor/vieja del camping es?', ['Chaks', 'Gaby', 'Floro', 'Nacho'], 2),
    Q('¿Qué no puede faltar en el camping?', ['Velas', 'Halls', 'Delfin', 'Linterna'], 2),
    Q('¿Quién es el famoso Colibrí?', ['La Tia Yaya', 'Arturo Zuñiga', 'Alfredinho Ossa', 'Cristian el Alto'], 2),
    Q('¿La persona más rubia es?', ['Dante Badagnani', 'Arturo Zuñiga', 'Lucia Santelices', 'Elisa Irribarra'], 0),
    Q('¿Y cómo le gusta la piña a la tía?', ['Asada y en la pizza', 'A la tia le gusta la piña no ma', 'No le gusta', 'A la tia le gusta la gorda pelaa'], 3),
  ].map(q => ({ id: 'q' + ++n, ...q })),
};

module.exports = quiz;
