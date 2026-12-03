// Excepciones del dominio de usuarios.
// Aquí van las que usan varias historias; cada historia añadirá las suyas en su rama
// (por ejemplo, UserExistsAlreadyException en la HU01).

// Se lanza cuando se intenta algo que requiere la sesión iniciada (HU03, HU04, HU05 y HU11-HU14)
export class NotLoggedInUserException extends Error {   // Clase que herda de Error
  constructor() {
    super('El usuario no tiene la sesión iniciada');    // El mensaje del error, se llama a super, igual que en java llama al constructor de la clase padre (Error)
    this.name = 'NotLoggedInUserException';             // El nombre que se verá cuando salte
  }
}

// Se lanza al intentar cerrar sesión con un proceso en ejecución (HU04)
export class InProgressProcessException extends Error {
  constructor() {
    super('Hay un proceso en ejecución');
    this.name = 'InProgressProcessException';
  }
}
// Se lanza cuando se intenta inicar sesión con una contraseña incorrecta (HU02)
export class WrongPasswordException extends Error {
  constructor() {
    super('La contraseña no es correcta');
    this.name = 'WrongPasswordException';
  }
}
// Se lanza al modificar un dato de la cuenta con un valor no válido, por ejemplo un teléfono sin 9 dígitos (HU03)
export class WrongModificationException extends Error {
  constructor() {
    super('El dato modificado no es válido');
    this.name = 'WrongModificationException';
  }
}
// Se lanza al registrarse con un correo que ya está registrado (HU01)
export class UserExistsAlreadyException extends Error {
  constructor() {
    super('Ya existe un usuario con ese correo');
    this.name = 'UserExistsAlreadyException';
  }
}
