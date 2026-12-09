//! Trouve le coupable : moteur du jeu (simulation de la foule, profils des coupables, modes, campagne)
//! et serveur local qui sert l'interface web (web/) et son API.
pub mod hasard;
pub mod donnees;
pub mod plan;
pub mod sim;
pub mod niveaux;
pub mod serveur;
#[cfg(test)]
mod essais;
