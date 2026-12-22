package com.bloomtime.repository;

import com.bloomtime.entity.Flower;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface FlowerRepository extends JpaRepository<Flower, Long> {
    Optional<Flower> findBySlug(String slug);
}
