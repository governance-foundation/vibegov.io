'use strict';

// Compare declared role identifiers only. This cannot authenticate a principal.
module.exports = value => value.normalize('NFKC').trim().toLowerCase();
