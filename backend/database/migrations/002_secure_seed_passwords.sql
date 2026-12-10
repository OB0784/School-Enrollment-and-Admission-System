USE `school_admission_db`;

UPDATE `users`
SET `password_hash` = '$2y$10$wu2kAj6gYD.nH2RDSumQPOWJyxZH3TPRUl/2/gLGRqDh2uHjQUVTK'
WHERE `username` = 'admin'
  AND `password_hash` = '$2y$10$qEOFibtL74oo2BzskWIPBOK84dD8WIWSIOGUmzbwOlnSaCNo.W94.';

UPDATE `users`
SET `password_hash` = '$2y$10$NWJKbup9JIgTwqbzs3XjPeUMqiOkS59/7rwUdLIBntbDZ8rQhbuxC'
WHERE `username` = 'admissions'
  AND `password_hash` = '$2y$10$qEOFibtL74oo2BzskWIPBOK84dD8WIWSIOGUmzbwOlnSaCNo.W94.';

UPDATE `users`
SET `password_hash` = '$2y$10$QrIHNaQqhf72L/a.RC5uMOZakGl1dnUNP0eGxyLfPzi7gtGkEAnQ6'
WHERE `username` = 'headteacher'
  AND `password_hash` = '$2y$10$qEOFibtL74oo2BzskWIPBOK84dD8WIWSIOGUmzbwOlnSaCNo.W94.';

UPDATE `users`
SET `password_hash` = '$2y$10$MD3iFw.lSre9EoBIfAFtU.a6rjYquX4DwSYdeGWN.vGLo5aEcDI7u'
WHERE `username` = 'bursar'
  AND `password_hash` = '$2y$10$qEOFibtL74oo2BzskWIPBOK84dD8WIWSIOGUmzbwOlnSaCNo.W94.';

UPDATE `users`
SET `password_hash` = '$2y$10$zPbGKtPVZ/uOXLh2CYitZedVM8mpU21dYlZQj2BFlAjltNS/ydKZu'
WHERE `username` = 'examiner'
  AND `password_hash` = '$2y$10$qEOFibtL74oo2BzskWIPBOK84dD8WIWSIOGUmzbwOlnSaCNo.W94.';
