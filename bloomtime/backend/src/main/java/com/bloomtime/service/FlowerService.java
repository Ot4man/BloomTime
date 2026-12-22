package com.bloomtime.service;

import com.bloomtime.dto.FlowerResponse;
import com.bloomtime.exception.ResourceNotFoundException;
import com.bloomtime.repository.FlowerRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@Transactional(readOnly = true)
public class FlowerService {

    private final FlowerRepository flowerRepository;

    public FlowerService(FlowerRepository flowerRepository) {
        this.flowerRepository = flowerRepository;
    }

    public List<FlowerResponse> findAll() {
        return flowerRepository.findAll()
                .stream()
                .map(FlowerResponse::from)
                .toList();
    }

    public FlowerResponse findById(Long id) {
        return flowerRepository.findById(id)
                .map(FlowerResponse::from)
                .orElseThrow(() -> new ResourceNotFoundException("Flower not found with id: " + id));
    }
}
